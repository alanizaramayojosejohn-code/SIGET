import type { ConfigApp } from '../../config/entorno.js';
import { ErrorCuentaExistente, type AprovisionadorCuentas } from '../../core/autenticacion/aprovisionador-cuentas.js';
import { ErrorApp, ErrorSolicitudInvalida } from '../../core/http/errores.js';
import { registrador } from '../../core/registrador.js';
import { parteLocalCorreoEstudiante } from './correo-estudiante.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { DocenteActivo, UsuariosRepository } from '../usuarios/usuarios.repository.js';
import type { ImportarEstudiantesDto } from './dto/importar-estudiantes.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';

/** La contraseña provisional es el carnet seguido de este texto; deben cambiarla al ingresar. */
export const SUFIJO_PASSWORD = 'sisINF';

const CODIGO_ESTUDIANTE = /^\d{4}-\d{5}$/;
const CARNET = /^[0-9A-Za-z-]{5,20}$/;

const compactar = (texto: string | undefined) => (texto ?? '').trim().replace(/\s+/g, ' ');

export type EstadoFilaImportacion = 'valida' | 'invalida' | 'creada' | 'parcial' | 'fallida';

export interface ResultadoFilaImportacion {
  /** Número de fila en el archivo, contando desde 1 sin el encabezado. */
  fila: number;
  nombre: string;
  correo: string;
  carnet: string;
  codigoEstudiante: string | null;
  carrera: string | null;
  mencion: string | null;
  /** Asesor que se le reserva; al registrar su tema pasa a su proyecto. */
  asesor: { id: string; nombre: string } | null;
  /** El correo ya existía con ese «nombre.apellido» y se le añadió un número. */
  correoAjustado: boolean;
  estado: EstadoFilaImportacion;
  errores: string[];
}

const mensajeDe = (error: unknown) =>
  error instanceof ErrorApp ? error.message : 'Error inesperado, inténtalo de nuevo';

/**
 * Alta masiva de estudiantes: cuenta de Firebase y usuario, con carrera, mención y un asesor
 * reservado opcional. La tesis no se crea aquí: nace cuando el estudiante registra su tema.
 */
export class ImportacionesService {
  constructor(
    private readonly usuarios: UsuariosRepository,
    private readonly tesisRepo: TesisRepository,
    private readonly tesis: TesisService,
    private readonly cuentas: AprovisionadorCuentas,
    private readonly config: ConfigApp,
  ) {}

  async importarEstudiantes(dto: ImportarEstudiantesDto) {
    const soloValidar = dto.soloValidar !== false;
    const resultados = await this.validar(dto);

    if (!soloValidar) {
      for (const resultado of resultados) {
        if (resultado.estado === 'valida') await this.crear(resultado);
      }
    }
    return { soloValidar, resumen: this.resumir(resultados), filas: resultados };
  }

  private resumir(filas: ResultadoFilaImportacion[]) {
    const contar = (estado: EstadoFilaImportacion) => filas.filter((f) => f.estado === estado).length;
    return {
      total: filas.length,
      validas: contar('valida'),
      invalidas: contar('invalida'),
      creadas: contar('creada'),
      parciales: contar('parcial'),
      fallidas: contar('fallida'),
    };
  }

  // ── Validación ───────────────────────────────────────────────

  private async validar(dto: ImportarEstudiantesDto): Promise<ResultadoFilaImportacion[]> {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    const capacidad = this.config.ADVISOR_CAPACITY;

    const existentes = await this.usuarios.listarCorreosYCodigos();
    const correosOcupados = new Set(existentes.map((u) => u.correo));
    const codigosOcupados = new Set(existentes.flatMap((u) => (u.codigoEstudiante ? [u.codigoEstudiante] : [])));

    const filasAsesores = await this.usuarios.listarDocentesActivos();
    const asesores = new Map(filasAsesores.map((a) => [a.correo, a]));
    const proyectada = await this.tesisRepo.cargaPorAsesor();

    let asesorPorDefecto: DocenteActivo | undefined;
    if (dto.asesorPorDefectoId) {
      asesorPorDefecto = filasAsesores.find((a) => a.id === dto.asesorPorDefectoId);
      if (!asesorPorDefecto) throw new ErrorSolicitudInvalida('El asesor elegido no es un docente activo');
    }

    const carnetsVistos = new Map<string, number>();
    const codigosVistos = new Map<string, number>();

    return dto.filas.map((fila, indice): ResultadoFilaImportacion => {
      const numero = indice + 1;
      const errores: string[] = [];
      const nombres = compactar(fila.nombres);
      const apellidos = compactar(fila.apellidos);
      const carnet = compactar(fila.carnet).replace(/\s/g, '');

      if (nombres.length < 2) errores.push('Falta el nombre');
      if (apellidos.length < 2) errores.push('Falta el apellido');

      if (!CARNET.test(carnet)) errores.push('Carnet inválido (de 5 a 20 letras, números o guion)');
      else {
        const primero = carnetsVistos.get(carnet.toLowerCase());
        if (primero) errores.push(`Carnet repetido (ya está en la fila ${primero})`);
        else carnetsVistos.set(carnet.toLowerCase(), numero);
      }

      const codigoEstudiante = compactar(fila.codigo) || null;
      if (codigoEstudiante) {
        if (!CODIGO_ESTUDIANTE.test(codigoEstudiante)) errores.push('El código debe tener el formato AAAA-NNNNN');
        else if (codigosOcupados.has(codigoEstudiante)) errores.push('Ese código universitario ya está asignado');
        else if (codigosVistos.has(codigoEstudiante)) errores.push(`Código repetido (ya está en la fila ${codigosVistos.get(codigoEstudiante)})`);
        else codigosVistos.set(codigoEstudiante, numero);
      }

      // Correo: nombre.apellido, con un número si ya existe otro igual.
      let correo = '';
      let correoAjustado = false;
      const parteLocal = parteLocalCorreoEstudiante(nombres, apellidos);
      if (parteLocal) {
        correo = `${parteLocal}@${dominio}`;
        for (let n = 2; correosOcupados.has(correo); n++) {
          correo = `${parteLocal}${n}@${dominio}`;
          correoAjustado = true;
        }
      } else if (nombres.length >= 2 && apellidos.length >= 2) {
        errores.push('No se pudo formar el correo con ese nombre y apellido (usa letras)');
      }

      // Carrera, mención y asesor (opcional: sin asesor el estudiante entrega directo).
      const carrera = compactar(fila.carrera) || null;
      const mencion = compactar(fila.mencion) || null;
      const correoAsesor = compactar(fila.asesor).toLowerCase();
      let asesor: { id: string; nombre: string } | null = null;

      const elegido = correoAsesor ? asesores.get(correoAsesor) : asesorPorDefecto;
      if (correoAsesor && !elegido) errores.push(`El asesor ${correoAsesor} no es un docente activo`);
      if (elegido) {
        asesor = { id: elegido.id, nombre: elegido.nombre };
        if ((proyectada.get(elegido.id) ?? 0) >= capacidad) {
          errores.push(`${elegido.nombre} ya alcanzó el máximo de ${capacidad} estudiantes`);
        }
      }

      if (!errores.length) {
        correosOcupados.add(correo);
        if (asesor) proyectada.set(asesor.id, (proyectada.get(asesor.id) ?? 0) + 1);
      }

      return {
        fila: numero,
        nombre: `${nombres} ${apellidos}`.trim(),
        correo,
        carnet,
        codigoEstudiante,
        carrera,
        mencion,
        asesor,
        correoAjustado,
        estado: errores.length ? 'invalida' : 'valida',
        errores,
      };
    });
  }

  // ── Creación ─────────────────────────────────────────────────

  /** Crea la cuenta de Firebase, el usuario y su asesor reservado. Un fallo no detiene a las demás filas. */
  private async crear(resultado: ResultadoFilaImportacion) {
    let uidFirebase: string | null = null;
    let usuario: Usuario;

    try {
      uidFirebase = await this.cuentas.crearCuenta({
        correo: resultado.correo,
        password: `${resultado.carnet}${SUFIJO_PASSWORD}`,
        nombre: resultado.nombre,
      });
      usuario = await this.usuarios.crear({
        uidFirebase,
        correo: resultado.correo,
        nombre: resultado.nombre,
        rol: 'universitario',
        codigoEstudiante: resultado.codigoEstudiante,
        area: null,
        carrera: resultado.carrera,
        mencion: resultado.mencion,
        ultimoAccesoEn: null,
        debeCambiarPassword: true,
      });
    } catch (error) {
      if (uidFirebase) await this.cuentas.eliminarCuenta(uidFirebase).catch(() => undefined);
      resultado.estado = 'fallida';
      resultado.errores.push(
        error instanceof ErrorCuentaExistente
          ? 'Ya existe una cuenta de Firebase con ese correo'
          : `No se pudo crear la cuenta: ${mensajeDe(error)}`,
      );
      if (!(error instanceof ErrorCuentaExistente) && !(error instanceof ErrorApp)) {
        registrador.error(`Fila ${resultado.fila}: ${(error as Error).message}`);
      }
      return;
    }

    if (!resultado.asesor) {
      resultado.estado = 'creada';
      return;
    }

    try {
      await this.tesis.asignarTutorAEstudiante(usuario.id, resultado.asesor.id, 'asesor');
      resultado.estado = 'creada';
    } catch (error) {
      resultado.estado = 'parcial';
      resultado.errores.push(`Usuario creado, pero no se pudo reservar el asesor: ${mensajeDe(error)}`);
      if (!(error instanceof ErrorApp)) registrador.error(`Fila ${resultado.fila}: ${(error as Error).message}`);
    }
  }
}
