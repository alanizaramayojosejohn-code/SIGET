import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { User } from './user.entity.js';
import type { UserRole } from './user-role.js';

export interface Identity {
  uid: string;
  email: string;
  name?: string;
}

const POSTGRES_UNIQUE_VIOLATION = '23505';
const ACCESS_REFRESH_MS = 5 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  findAll(roles?: UserRole[]) {
    return this.users.find({ where: roles?.length ? { role: In(roles) } : {}, order: { createdAt: 'ASC' } });
  }

  async findOne(id: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  /**
   * Pre-registra a un usuario (administrador): queda con su rol y datos, sin cuenta de Firebase todavía.
   * En su primer ingreso con ese correo institucional, `findOrProvision` enlaza su cuenta.
   */
  async create(dto: CreateUserDto) {
    const domain = this.config.get<string>('INSTITUTIONAL_EMAIL_DOMAIN')!;
    if (!dto.email.endsWith(`@${domain}`)) {
      throw new BadRequestException(`Solo se permite el correo institucional (@${domain})`);
    }
    if (await this.users.existsBy({ email: dto.email })) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
    if (dto.studentCode && (await this.users.existsBy({ studentCode: dto.studentCode }))) {
      throw new ConflictException('Ese código universitario ya está asignado a otro usuario');
    }

    try {
      return await this.users.save(
        this.users.create({
          firebaseUid: null,
          email: dto.email,
          name: dto.name,
          role: dto.role,
          studentCode: dto.studentCode ?? null,
          area: dto.area?.trim() || null,
          lastAccessAt: null,
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) {
        throw new ConflictException('Ya existe un usuario con ese correo o código universitario');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.findOne(id);
    Object.assign(user, dto);
    try {
      return await this.users.save(user);
    } catch (error) {
      if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) {
        throw new ConflictException('Ese código universitario ya está asignado a otro usuario');
      }
      throw error;
    }
  }

  /** La persona ya eligió su propia contraseña: se levanta la restricción de la provisional. */
  async markPasswordChanged(user: User): Promise<void> {
    user.mustChangePassword = false;
    await this.users.update({ id: user.id }, { mustChangePassword: false });
  }

  /** Registra el acceso del usuario; escribe como máximo una vez cada `ACCESS_REFRESH_MS`. */
  async touchAccess(user: User): Promise<void> {
    const now = new Date();
    if (user.lastAccessAt && now.getTime() - user.lastAccessAt.getTime() < ACCESS_REFRESH_MS) return;
    user.lastAccessAt = now;
    await this.users.update({ id: user.id }, { lastAccessAt: now });
  }

  /**
   * Devuelve el usuario de esta identidad de Firebase; si es su primer ingreso lo crea.
   * Todo usuario nuevo es «universitario», salvo el correo definido en BOOTSTRAP_ADMIN_EMAIL,
   * que nace administrador para poder asignar los demás roles.
   */
  async findOrProvision({ uid, email, name }: Identity): Promise<User> {
    const existing = await this.users.findOneBy({ firebaseUid: uid });
    if (existing) return existing;

    // Pre-registrado por el administrador: este es su primer ingreso, se enlaza la cuenta de Firebase.
    const preregistered = await this.users.findOneBy({ email });
    if (preregistered && preregistered.firebaseUid === null) {
      const linked = await this.users.update({ id: preregistered.id, firebaseUid: IsNull() }, { firebaseUid: uid });
      if (linked.affected) return { ...preregistered, firebaseUid: uid } as User;
      // Otra petición simultánea lo enlazó primero.
      const winner = await this.users.findOneBy({ firebaseUid: uid });
      if (winner) return winner;
      throw new ConflictException('Ya existe una cuenta con este correo');
    }

    const bootstrap = this.config.get<string>('BOOTSTRAP_ADMIN_EMAIL');
    const user = this.users.create({
      firebaseUid: uid,
      email,
      studentCode: null,
      area: null,
      lastAccessAt: null,
      name: name?.trim() || email.split('@')[0],
      role: bootstrap && bootstrap === email ? 'administrador' : 'universitario',
    });

    try {
      return await this.users.save(user);
    } catch (error) {
      // Dos peticiones simultáneas del primer ingreso: la segunda lee lo que creó la primera.
      if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) {
        const created = await this.users.findOneBy({ firebaseUid: uid });
        if (created) return created;
        throw new ConflictException('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }
}
