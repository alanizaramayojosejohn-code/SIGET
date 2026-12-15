import type { BadgeTone, IconName, TableColumn } from '@/ui'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { AccountStatus, UserApi, UserRow } from '@/models/vistas.model'

/** Tope de tesis por docente (el mismo que muestra el indicador «Docentes sin cupo»). */
export const TUTOR_CAPACITY = 8
export const STUDENT_CODE_FORMAT = /^\d{4}-\d{5}$/

/** Mensaje de error del código de estudiante, o `''` si está vacío o es válido. */
export function errorCodigo(code: string): string {
  const limpio = code.trim()
  return limpio && !STUDENT_CODE_FORMAT.test(limpio) ? 'Usa el formato AAAA-NNNNN (ej. 2019-45088).' : ''
}

export function statusOf(u: Pick<UserApi, 'active' | 'firebaseUid'>): AccountStatus {
  if (!u.active) return 'inactivo'
  return u.firebaseUid === null ? 'pendiente' : 'activo'
}

export function toRow(u: UserApi, theses: TesisApiCompleta[], capacidad: number = TUTOR_CAPACITY): UserRow {
  const advising = theses.filter((t) => t.tutores.some((tutor) => tutor.id === u.id)).length
  const ownThesis = theses.filter((t) => t.estudiante.id === u.id).length
  const isTutor = u.role === 'docente'

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    secondaryRoles: u.extraRoles ?? [],
    code: u.studentCode,
    area: u.area ?? '—',
    career: u.career ?? null,
    mention: u.mention ?? null,
    status: statusOf(u),
    load: isTutor ? advising : ownThesis,
    capacity: isTutor ? capacidad : null,
    lastAccess: u.lastAccessAt,
    createdAt: u.createdAt ?? null,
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

export const statusMeta: Record<AccountStatus, { label: string; tone: BadgeTone; icon: IconName }> = {
  activo: { label: 'Activo', tone: 'success', icon: 'check-circle' },
  pendiente: { label: 'Pendiente', tone: 'warning', icon: 'mail' },
  inactivo: { label: 'Inactivo', tone: 'outline', icon: 'lock' },
}

export function loadTone(row: UserRow) {
  if (!row.capacity) return 'accent' as const
  const pct = (row.load / row.capacity) * 100
  if (pct >= 100) return 'danger' as const
  if (pct >= 85) return 'warning' as const
  return 'accent' as const
}

export const accountLabel: Record<AccountStatus, string> = {
  activo: 'Activo',
  inactivo: 'Inactivo',
  pendiente: 'Sin ingresar',
}
