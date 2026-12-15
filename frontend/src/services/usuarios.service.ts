import { http } from '@/services/http'
import type { AsesorCargaApi } from '@/models/tesis.model'
import type { RespuestaImportacion, UsuarioDetalleApi, CambiosUsuario } from '@/models/vistas.model'
import type { ListarUsuariosParams } from '@/models/usuario.model'

export function listarUsuarios(params: ListarUsuariosParams = {}): Promise<UsuarioDetalleApi[]> {
  return http.get<UsuarioDetalleApi[]>('/usuarios', { params }).then((r) => r.data)
}

export function listarTodosUsuarios(params: ListarUsuariosParams = {}): Promise<UsuarioDetalleApi[]> {
  return listarUsuarios(params)
}

export interface DatosUsuario {
  nombre: string
  correo: string
  rol: string
  rolesExtra?: string[]
  codigoEstudiante?: string
  area?: string
  carrera?: string
  mencion?: string
}

export function crearUsuario(datos: DatosUsuario): Promise<void> {
  return http.post('/usuarios', datos).then(() => undefined)
}

export function actualizarUsuario(id: string, datos: CambiosUsuario): Promise<UsuarioDetalleApi> {
  return http.patch<UsuarioDetalleApi>(`/usuarios/${id}`, datos).then((r) => r.data)
}

// ── Docentes y carga ─────────────────────────────────────────

export interface CargaDocente {
  capacidad: number
  datos: AsesorCargaApi[]
}

export function listarCargaDocente(): Promise<CargaDocente> {
  return http.get<CargaDocente>('/asesores/carga').then((r) => r.data)
}

export function asignarTutor(
  tesisId: string,
  tutorId: string,
  rol = 'asesor',
): Promise<void> {
  return http.put(`/tesis/${tesisId}/tutores/${tutorId}`, { rol }).then(() => undefined)
}

/** Cambia el asesor de una tesis (una sola operación en el servidor; respeta el cupo). */
export function reasignarAsesor(tesisId: string, tutorId: string): Promise<void> {
  return http.put(`/tesis/${tesisId}/asesor`, { tutorId }).then(() => undefined)
}

export interface TutorReservadoApi {
  id: string
  nombre: string
  correo: string
  area: string | null
  rol: 'asesor' | 'coasesor' | 'metodologo'
}

/** Asigna un tutor a un estudiante, tenga o no tesis registrada. */
export function asignarTutorAEstudiante(
  estudianteId: string,
  tutorId: string,
  rol = 'asesor',
): Promise<TutorReservadoApi[]> {
  return http
    .put<TutorReservadoApi[]>(`/usuarios/${estudianteId}/asesores/${tutorId}`, { rol })
    .then((r) => r.data)
}

export function quitarTutorAEstudiante(estudianteId: string, tutorId: string): Promise<void> {
  return http.delete(`/usuarios/${estudianteId}/asesores/${tutorId}`).then(() => undefined)
}

/** Tutores reservados del estudiante autenticado (cuando aún no tiene tesis). */
export function listarMisAsesores(): Promise<TutorReservadoApi[]> {
  return http.get<TutorReservadoApi[]>('/usuarios/yo/asesores').then((r) => r.data)
}

export function asignarJurado(
  tesisId: string,
  jurado: { juradoIds: string[] },
): Promise<void> {
  return http.put(`/tesis/${tesisId}/jurado`, jurado).then(() => undefined)
}

// ── Alta masiva ──────────────────────────────────────────────

export interface DatosImportacion {
  filas: unknown[]
  soloValidar: boolean
  asesorPorDefectoId?: string
}

export function importarEstudiantes(datos: DatosImportacion): Promise<RespuestaImportacion> {
  return http
    .post<RespuestaImportacion>('/importaciones/estudiantes', datos, { timeout: 180_000 })
    .then((r) => r.data)
}
