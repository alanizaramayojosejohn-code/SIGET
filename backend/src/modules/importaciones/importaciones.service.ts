import type { AppConfig } from '../../config/env.js';
import { AccountExistsError, type AccountProvisioner } from '../../core/auth/account-provisioner.js';
import { AppError, BadRequestError } from '../../core/http/errors.js';
import { logger } from '../../core/logger.js';
import { studentEmailLocal } from './student-email.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { DocenteActivo, UsuariosRepository } from '../usuarios/usuarios.repository.js';
import type { ImportarEstudiantesDto } from './dto/importar-estudiantes.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';

/** La contraseña provisional es el carnet seguido de este texto; deben cambiarla al ingresar. */
export const SUFIJO_PASSWORD = 'sisINF';

const CODIGO_ESTUDIANTE = /^\d{4}-\d{5}$/;
const CARNET = /^[0-9A-Za-z-]{5,20}$/;

const compactar = (texto: string | undefined) => (texto ?? '').trim().replace(/\s+/g, ' ');

export type EstadoFilaImportacion = 'valid' | 'invalid' | 'created' | 'partial' | 'failed';

export interface ResultadoFilaImportacion {
  /** Número de fila en el archivo, contando desde 1 sin el encabezado. */
  row: number;
  name: string;
  email: string;
  carnet: string;
  studentCode: string | null;
  career: string | null;
  mention: string | null;
  /** Asesor que se le reserva; al registrar su tema pasa a su proyecto. */
  advisor: { id: string; name: string } | null;
  /** El correo ya existía con ese «nombre.apellido» y se le añadió un número. */
  emailAdjusted: boolean;
  status: EstadoFilaImportacion;
  errors: string[];
}

const mensajeDe = (error: unknown) =>
  error instanceof AppError ? error.message : 'Error inesperado, inténtalo de nuevo';

/**
 * Alta masiva de estudiantes: cuenta de Firebase y usuario, con carrera, mención y un asesor
 * reservado opcional. La tesis no se crea aquí: nace cuando el estudiante registra su tema.
 */
export class ImportacionesService {
  constructor(
    private readonly usuarios: UsuariosRepository,
    private readonly tesisRepo: TesisRepository,
    private readonly tesis: TesisService,
    private readonly cuentas: AccountProvisioner,
    private readonly config: AppConfig,
  ) {}

  async importarEstudiantes(dto: ImportarEstudiantesDto) {
    const dryRun = dto.dryRun !== false;
    const resultados = await this.validar(dto);

    if (!dryRun) {
      for (const resultado of resultados) {
        if (resultado.status === 'valid') await this.crear(resultado);
      }
    }
    return { dryRun, summary: this.resumir(resultados), rows: resultados };
  }

  private resumir(filas: ResultadoFilaImportacion[]) {
    const contar = (estado: EstadoFilaImportacion) => filas.filter((f) => f.status === estado).length;
    return {
      total: filas.length,
      valid: contar('valid'),
      invalid: contar('invalid'),
      created: contar('created'),
      partial: contar('partial'),
      failed: contar('failed'),
    };
  }

  // ── Validación ───────────────────────────────────────────────

  private async validar(dto: ImportarEstudiantesDto): Promise<ResultadoFilaImportacion[]> {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    const capacidad = this.config.ADVISOR_CAPACITY;

    const existentes = await this.usuarios.listarCorreosYCodigos();
    const correosOcupados = new Set(existentes.map((u) => u.email));
    const codigosOcupados = new Set(existentes.flatMap((u) => (u.studentCode ? [u.studentCode] : [])));

    const filasAsesores = await this.usuarios.listarDocentesActivos();
    const asesores = new Map(filasAsesores.map((a) => [a.email, a]));
    const proyectada = await this.tesisRepo.cargaPorAsesor();

    let asesorPorDefecto: DocenteActivo | undefined;
    if (dto.defaultAdvisorId) {
      asesorPorDefecto = filasAsesores.find((a) => a.id === dto.defaultAdvisorId);
      if (!asesorPorDefecto) throw new BadRequestError('El asesor elegido no es un docente activo');
    }

    const carnetsVistos = new Map<string, number>();
    const codigosVistos = new Map<string, number>();

    return dto.rows.map((fila, indice): ResultadoFilaImportacion => {
      const row = indice + 1;
      const errors: string[] = [];
      const nombres = compactar(fila.nombres);
      const apellidos = compactar(fila.apellidos);
      const carnet = compactar(fila.carnet).replace(/\s/g, '');

      if (nombres.length < 2) errors.push('Falta el nombre');
      if (apellidos.length < 2) errors.push('Falta el apellido');

      if (!CARNET.test(carnet)) errors.push('Carnet inválido (de 5 a 20 letras, números o guion)');
      else {
        const primero = carnetsVistos.get(carnet.toLowerCase());
        if (primero) errors.push(`Carnet repetido (ya está en la fila ${primero})`);
        else carnetsVistos.set(carnet.toLowerCase(), row);
      }

      const studentCode = compactar(fila.codigo) || null;
      if (studentCode) {
        if (!CODIGO_ESTUDIANTE.test(studentCode)) errors.push('El código debe tener el formato AAAA-NNNNN');
        else if (codigosOcupados.has(studentCode)) errors.push('Ese código universitario ya está asignado');
        else if (codigosVistos.has(studentCode)) errors.push(`Código repetido (ya está en la fila ${codigosVistos.get(studentCode)})`);
        else codigosVistos.set(studentCode, row);
      }

      // Correo: nombre.apellido, con un número si ya existe otro igual.
      let email = '';
      let emailAdjusted = false;
      const local = studentEmailLocal(nombres, apellidos);
      if (local) {
        email = `${local}@${dominio}`;
        for (let n = 2; correosOcupados.has(email); n++) {
          email = `${local}${n}@${dominio}`;
          emailAdjusted = true;
        }
      } else if (nombres.length >= 2 && apellidos.length >= 2) {
        errors.push('No se pudo formar el correo con ese nombre y apellido (usa letras)');
      }

      // Carrera, mención y asesor (opcional: sin asesor el estudiante entrega directo).
      const career = compactar(fila.carrera) || null;
      const mention = compactar(fila.mencion) || null;
      const correoAsesor = compactar(fila.asesor).toLowerCase();
      let advisor: { id: string; name: string } | null = null;

      const elegido = correoAsesor ? asesores.get(correoAsesor) : asesorPorDefecto;
      if (correoAsesor && !elegido) errors.push(`El asesor ${correoAsesor} no es un docente activo`);
      if (elegido) {
        advisor = { id: elegido.id, name: elegido.name };
        if ((proyectada.get(elegido.id) ?? 0) >= capacidad) {
          errors.push(`${elegido.name} ya alcanzó el máximo de ${capacidad} estudiantes`);
        }
      }

      if (!errors.length) {
        correosOcupados.add(email);
        if (advisor) proyectada.set(advisor.id, (proyectada.get(advisor.id) ?? 0) + 1);
      }

      return {
        row,
        name: `${nombres} ${apellidos}`.trim(),
        email,
        carnet,
        studentCode,
        career,
        mention,
        advisor,
        emailAdjusted,
        status: errors.length ? 'invalid' : 'valid',
        errors,
      };
    });
  }

  // ── Creación ─────────────────────────────────────────────────

  /** Crea la cuenta de Firebase, el usuario y su asesor reservado. Un fallo no detiene a las demás filas. */
  private async crear(resultado: ResultadoFilaImportacion) {
    let uid: string | null = null;
    let usuario: User;

    try {
      uid = await this.cuentas.createAccount({
        email: resultado.email,
        password: `${resultado.carnet}${SUFIJO_PASSWORD}`,
        name: resultado.name,
      });
      usuario = await this.usuarios.crear({
        firebaseUid: uid,
        email: resultado.email,
        name: resultado.name,
        role: 'universitario',
        studentCode: resultado.studentCode,
        area: null,
        career: resultado.career,
        mention: resultado.mention,
        lastAccessAt: null,
        mustChangePassword: true,
      });
    } catch (error) {
      if (uid) await this.cuentas.deleteAccount(uid).catch(() => undefined);
      resultado.status = 'failed';
      resultado.errors.push(
        error instanceof AccountExistsError
          ? 'Ya existe una cuenta de Firebase con ese correo'
          : `No se pudo crear la cuenta: ${mensajeDe(error)}`,
      );
      if (!(error instanceof AccountExistsError) && !(error instanceof AppError)) {
        logger.error(`Fila ${resultado.row}: ${(error as Error).message}`);
      }
      return;
    }

    if (!resultado.advisor) {
      resultado.status = 'created';
      return;
    }

    try {
      await this.tesis.asignarTutorAEstudiante(usuario.id, resultado.advisor.id, 'asesor');
      resultado.status = 'created';
    } catch (error) {
      resultado.status = 'partial';
      resultado.errors.push(`Usuario creado, pero no se pudo reservar el asesor: ${mensajeDe(error)}`);
      if (!(error instanceof AppError)) logger.error(`Fila ${resultado.row}: ${(error as Error).message}`);
    }
  }
}
