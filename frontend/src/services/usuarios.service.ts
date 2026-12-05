import { http, listarTodo } from '@/services/http'
import type { AsesorCargaApi } from '@/models/tesis.model'
import type { ImportResponse, UserApi, UserPatch } from '@/models/vistas.model'

export function listarUsuarios(params: Record<string, unknown> = {}): Promise<UserApi[]> {
  return http.get<UserApi[]>('/users', { params }).then((r) => r.data)
}

export function listarTodosUsuarios(params: Record<string, unknown> = {}): Promise<UserApi[]> {
  return listarTodo<UserApi>('/users', params)
}

export interface DatosUsuario {
  name: string
  email: string
  role: string
  studentCode?: string
  area?: string
}

export function crearUsuario(datos: DatosUsuario): Promise<void> {
  return http.post('/users', datos).then(() => undefined)
}

export function actualizarUsuario(id: string, datos: UserPatch): Promise<UserApi> {
  return http.patch<UserApi>(`/users/${id}`, datos).then((r) => r.data)
}

// ── Docentes y carga ─────────────────────────────────────────

export interface CargaDocente {
  capacity: number
  data: AsesorCargaApi[]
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

export function asignarJurado(
  tesisId: string,
  jurado: { presidentId: string; secretaryId: string; vocalId: string },
): Promise<void> {
  return http.put(`/theses/${tesisId}/jury`, jurado).then(() => undefined)
}

// ── Alta masiva ──────────────────────────────────────────────

export interface DatosImportacion {
  rows: unknown[]
  period: string
  dryRun: boolean
  defaultAdvisorId?: string
}

export function importarEstudiantes(datos: DatosImportacion): Promise<ImportResponse> {
  return http
    .post<ImportResponse>('/imports/students', datos, { timeout: 180_000 })
    .then((r) => r.data)
}
