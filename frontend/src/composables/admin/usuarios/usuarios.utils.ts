import type { BadgeTone, IconName, TableColumn } from '@/ui'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { EstadoCuenta, UsuarioDetalleApi, FilaUsuario } from '@/models/vistas.model'

/** Tope de tesis por docente (el mismo que muestra el indicador «Docentes sin cupo»). */
export const TUTOR_CAPACITY = 8
export const STUDENT_CODE_FORMAT = /^\d{4}-\d{5}$/

/** Mensaje de error del código de estudiante, o `''` si está vacío o es válido. */
export function errorCodigo(code: string): string {
  const limpio = code.trim()
  return limpio && !STUDENT_CODE_FORMAT.test(limpio) ? 'Usa el formato AAAA-NNNNN (ej. 2019-45088).' : ''
}

export function estadoDe(u: Pick<UsuarioDetalleApi, 'activo' | 'uidFirebase'>): EstadoCuenta {
  if (!u.activo) return 'inactivo'
  return u.uidFirebase === null ? 'pendiente' : 'activo'
}

export function aFila(u: UsuarioDetalleApi, theses: TesisApiCompleta[], capacidad: number = TUTOR_CAPACITY): FilaUsuario {
  const advising = theses.filter((t) => t.tutores.some((tutor) => tutor.id === u.id)).length
  const tesisPropia = theses.filter((t) => t.estudiante.id === u.id).length
  const soyTutor = u.rol === 'docente'

  return {
    id: u.id,
    name: u.nombre,
    email: u.correo,
    role: u.rol,
    rolesSecundarios: u.rolesExtra ?? [],
    code: u.codigoEstudiante,
    area: u.area ?? '—',
    career: u.carrera ?? null,
    mention: u.mencion ?? null,
    status: estadoDe(u),
    load: soyTutor ? advising : tesisPropia,
    capacity: soyTutor ? capacidad : null,
    lastAccess: u.ultimoAccesoEn,
    createdAt: u.creadoEn ?? null,
  }
}

export const columns: TableColumn[] = [
  { key: 'name', label: 'Usuario' },
  { key: 'role', label: 'Rol', width: '9.5rem' },
  { key: 'area', label: 'Área / código', width: '11rem', hideOnMobile: true },
  { key: 'status', label: 'Estado', width: '7.5rem' },
  { key: 'load', label: 'Carga', width: '8rem', hideOnMobile: true },
  { key: 'lastAccess', label: 'Último acceso', width: '8rem', align: 'right' },
  { key: 'actions', label: '', width: '6.5rem', align: 'right' },
]

export const metaEstado: Record<EstadoCuenta, { label: string; tone: BadgeTone; icon: IconName }> = {
  activo: { label: 'Activo', tone: 'success', icon: 'check-circle' },
  pendiente: { label: 'Pendiente', tone: 'warning', icon: 'mail' },
  inactivo: { label: 'Inactivo', tone: 'outline', icon: 'lock' },
}

export function tonoCarga(row: FilaUsuario) {
  if (!row.capacity) return 'accent' as const
  const pct = (row.load / row.capacity) * 100
  if (pct >= 100) return 'danger' as const
  if (pct >= 85) return 'warning' as const
  return 'accent' as const
}

export const etiquetaCuenta: Record<EstadoCuenta, string> = {
  activo: 'Activo',
  inactivo: 'Inactivo',
  pendiente: 'Sin ingresar',
}
