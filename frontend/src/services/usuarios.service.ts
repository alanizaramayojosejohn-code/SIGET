import { http } from '@/services/http'
import type { AsesorCargaApi } from '@/models/tesis.model'
import type { ImportResponse, UserApi, UserPatch } from '@/models/vistas.model'
import type { ListarUsuariosParams } from '@/models/usuario.model'

export function listarUsuarios(params: ListarUsuariosParams = {}): Promise<UserApi[]> {
  return http.get<UserApi[]>('/users', { params }).then((r) => r.data)
}

export function listarTodosUsuarios(params: ListarUsuariosParams = {}): Promise<UserApi[]> {
  return listarUsuarios(params)
}

export interface DatosUsuario {
  name: string
  email: string
  role: string
  extraRoles?: string[]
  studentCode?: string
  area?: string
  career?: string
  mention?: string
}

export function crearUsuario(datos: DatosUsuario): Promise<void> {
  return http.post('/users', datos).then(() => undefined)
}

export function actualizarUsuario(id: string, datos: UserPatch): Promise<UserApi> {
  return http.patch<UserApi>(`/users/${id}`, datos).then((r) => r.data)
}

// ── Docentes y carga ─────────────────────────────────────────

export interface CargaDocente {
  capacidad: number
  datos: AsesorCargaApi[]
}

export function listarCargaDocente(): Promise<CargaDocente> {
  return http.get<CargaDocente>('/advisors/load').then((r) => r.data)
}

export function asignarTutor(
  tesisId: string,
  tutorId: string,
  role = 'asesor',
): Promise<void> {
  return http.put(`/theses/${tesisId}/tutors/${tutorId}`, { role }).then(() => undefined)
}

/** Cambia el asesor de una tesis (una sola operación en el servidor; respeta el cupo). */
export function reasignarAsesor(tesisId: string, tutorId: string): Promise<void> {
  return http.put(`/theses/${tesisId}/advisor`, { tutorId }).then(() => undefined)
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
  role = 'asesor',
): Promise<TutorReservadoApi[]> {
  return http
    .put<TutorReservadoApi[]>(`/users/${estudianteId}/advisors/${tutorId}`, { role })
    .then((r) => r.data)
}

export function quitarTutorAEstudiante(estudianteId: string, tutorId: string): Promise<void> {
  return http.delete(`/users/${estudianteId}/advisors/${tutorId}`).then(() => undefined)
}

/** Tutores reservados del estudiante autenticado (cuando aún no tiene tesis). */
export function listarMisAsesores(): Promise<TutorReservadoApi[]> {
  return http.get<TutorReservadoApi[]>('/users/me/advisors').then((r) => r.data)
}

export function asignarJurado(
  tesisId: string,
  jurado: { memberIds: string[] },
): Promise<void> {
  return http.put(`/theses/${tesisId}/jury`, jurado).then(() => undefined)
}

// ── Alta masiva ──────────────────────────────────────────────

export interface DatosImportacion {
  rows: unknown[]
  dryRun: boolean
  defaultAdvisorId?: string
}

export function importarEstudiantes(datos: DatosImportacion): Promise<ImportResponse> {
  return http
    .post<ImportResponse>('/imports/students', datos, { timeout: 180_000 })
    .then((r) => r.data)
}
