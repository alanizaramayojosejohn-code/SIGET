<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { exportarXlsx, imprimirDocumento, type ColumnaExport } from '@/lib/exportar'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import ImportEstudiantesModal from '@/components/ImportEstudiantesModal.vue'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDrawer,
  UiDropdown,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiPagination,
  UiProgress,
  UiSelect,
  UiStatCard,
  UiStatusBadge,
  UiTable,
  UiTabs,
  UiTooltip,
  formatDateTime,
  formatRelative,
  roleMeta,
  useToast,
  type ThesisStatus,
  type BadgeTone,
  type Crumb,
  type DropdownItem,
  type IconName,
  type SelectOption,
  type TabItem,
  type TableColumn,
  type UserRole,
} from '@/ui'

const toast = useToast()
const auth = useAuthStore()
const period = '2026-II'
const currentUserName = 'Mg. José Alaniz Ramayo'

/** Con backend, «Tú» se decide por el id de la sesión; en demo, por el nombre simulado. */
function isCurrentUser(row: { id: string; name: string }) {
  return backendEnabled ? row.id === auth.user?.id : row.name === currentUserName
}

/** ISO desplazado en días respecto a ahora. */
function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

// ── Usuarios ───────────────────────────────────────────────

type AccountStatus = 'activo' | 'inactivo' | 'pendiente'

interface UserRow {
  id: string
  name: string
  email: string
  role: UserRole
  secondaryRoles: UserRole[]
  code: string | null
  area: string
  status: AccountStatus
  load: number
  capacity: number | null
  lastAccess: string | null
  createdAt?: string | null
}

const seedRows: UserRow[] = [
  {
    id: 'u-admin-01',
    name: 'Ing. Marco Flores Quispe',
    email: 'marco.flores@sistemas.edu.bo',
    role: 'administrador',
    secondaryRoles: [],
    code: null,
    area: 'Oficina de Tecnologías de Información',
    status: 'activo',
    load: 0,
    capacity: null,
    lastAccess: inDays(0, 8, 5),
  },
  {
    id: 'u-coord-01',
    name: currentUserName,
    email: 'jose.alaniz@sistemas.edu.bo',
    role: 'administrador',
    secondaryRoles: ['docente'],
    code: null,
    area: 'Coordinación de tesis',
    status: 'activo',
    load: 0,
    capacity: null,
    lastAccess: inDays(0, 9, 30),
  },
  {
    id: 'u-doc-01',
    name: 'Dr. Raúl Ticona Flores',
    email: 'raul.ticona@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Redes e infraestructura',
    status: 'activo',
    load: 8,
    capacity: 8,
    lastAccess: inDays(0, 17),
  },
  {
    id: 'u-doc-02',
    name: 'Dr. Edwin Quispe Mamani',
    email: 'edwin.quispe@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Ingeniería de software',
    status: 'activo',
    load: 7,
    capacity: 8,
    lastAccess: inDays(-1, 16, 20),
  },
  {
    id: 'u-doc-03',
    name: 'Dr. Hernán Cáceres Loayza',
    email: 'hernan.caceres@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Sistemas inteligentes',
    status: 'activo',
    load: 6,
    capacity: 8,
    lastAccess: inDays(-2, 11, 10),
  },
  {
    id: 'u-doc-04',
    name: 'Mg. Carla Meneses Villar',
    email: 'carla.meneses@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Ciencia de datos',
    status: 'activo',
    load: 5,
    capacity: 8,
    lastAccess: inDays(0, 18, 30),
  },
  {
    id: 'u-doc-05',
    name: 'Mg. Sofía Ninaja Apaza',
    email: 'sofia.ninaja@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Gestión de TI',
    status: 'activo',
    load: 4,
    capacity: 8,
    lastAccess: inDays(-3, 10),
  },
  {
    id: 'u-doc-06',
    name: 'Mg. Lucía Paredes Rojas',
    email: 'lucia.paredes@sistemas.edu.bo',
    role: 'docente',
    secondaryRoles: ['jurado'],
    code: null,
    area: 'Ciberseguridad',
    status: 'inactivo',
    load: 3,
    capacity: 8,
    lastAccess: inDays(-40, 9),
  },
  {
    id: 'u-est-0188',
    name: 'Mariana Huanca Ccama',
    email: '2019-45120@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45120',
    area: 'Ingeniería de software',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-2, 16, 20),
  },
  {
    id: 'u-est-0191',
    name: 'Diego Mamani Peralta',
    email: '2019-45088@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45088',
    area: 'Ciencia de datos',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-1, 11, 5),
  },
  {
    id: 'u-est-0194',
    name: 'Rocío Condori Ayala',
    email: '2020-46011@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46011',
    area: 'Ciberseguridad',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-6, 9, 40),
  },
  {
    id: 'u-est-0197',
    name: 'Álvaro Pineda Luque',
    email: '2019-45203@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45203',
    area: 'Redes e infraestructura',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-3, 14, 15),
  },
  {
    id: 'u-est-0201',
    name: 'Brian Zapata Cutipa',
    email: '2018-44072@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2018-44072',
    area: 'Sistemas inteligentes',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-11, 8, 45),
  },
  {
    id: 'u-est-0202',
    name: 'Nayeli Vargas Chambi',
    email: '2020-46255@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46255',
    area: 'Gestión de TI',
    status: 'pendiente',
    load: 1,
    capacity: null,
    lastAccess: null,
  },
  {
    id: 'u-est-0203',
    name: 'Óscar Benavides Calla',
    email: '2019-45311@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45311',
    area: 'Sistemas inteligentes',
    status: 'pendiente',
    load: 1,
    capacity: null,
    lastAccess: null,
  },
  {
    id: 'u-est-0185',
    name: 'Fiorella Núñez Tapia',
    email: '2020-46307@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46307',
    area: 'Ingeniería de software',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-14, 12),
  },
  {
    id: 'u-est-0176',
    name: 'Jhonatan Arapa Yupanqui',
    email: '2018-44190@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2018-44190',
    area: 'Ciencia de datos',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-5, 18, 30),
  },
  {
    id: 'u-est-0180',
    name: 'Ariana Flores Quenaya',
    email: '2020-46520@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46520',
    area: 'Ingeniería de software',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-7, 10),
  },
  {
    id: 'u-est-0182',
    name: 'Luis Ccallo Mamani',
    email: '2019-45533@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45533',
    area: 'Ciberseguridad',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-4, 16, 50),
  },
  {
    id: 'u-est-0179',
    name: 'Camila Abarca Ruelas',
    email: '2018-44288@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2018-44288',
    area: 'Gestión de TI',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(0, 9, 10),
  },
  {
    id: 'u-est-0190',
    name: 'Sebastián Rojas Inquilla',
    email: '2020-46618@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46618',
    area: 'Sistemas inteligentes',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-1, 15),
  },
  {
    id: 'u-est-0163',
    name: 'Paola Choquehuanca Lipe',
    email: '2019-45640@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45640',
    area: 'Ingeniería de software',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-9, 11, 25),
  },
  {
    id: 'u-est-0171',
    name: 'Melisa Gutiérrez Pacho',
    email: '2020-46412@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46412',
    area: 'Ciencia de datos',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-21, 12, 45),
  },
  {
    id: 'u-est-0168',
    name: 'Renzo Salcedo Bustinza',
    email: '2019-45427@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2019-45427',
    area: 'Redes e infraestructura',
    status: 'activo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-35, 17),
  },
  {
    id: 'u-est-0155',
    name: 'Gabriel Aguilar Muñoz',
    email: '2018-44351@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2018-44351',
    area: 'Redes e infraestructura',
    status: 'inactivo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-48, 18),
  },
  {
    id: 'u-est-0142',
    name: 'Katherine Soto Rivera',
    email: '2020-46140@sistemas.edu.bo',
    role: 'universitario',
    secondaryRoles: [],
    code: '2020-46140',
    area: 'Gestión de TI',
    status: 'inactivo',
    load: 1,
    capacity: null,
    lastAccess: inDays(-120, 12),
  },
]

const rows = ref<UserRow[]>(backendEnabled ? [] : seedRows)
const loading = ref(backendEnabled)
const loadError = ref('')

/** Usuario tal como lo devuelve `GET /users`. */
interface UserApi {
  id: string
  name: string
  email: string
  role: UserRole
  studentCode: string | null
  area: string | null
  active: boolean
  createdAt?: string
  /** null: pre-registrado por el administrador, aún no ingresó. */
  firebaseUid?: string | null
  lastAccessAt: string | null
}

function statusOf(u: Pick<UserApi, 'active' | 'firebaseUid'>): AccountStatus {
  if (!u.active) return 'inactivo'
  return u.firebaseUid === null ? 'pendiente' : 'activo'
}

/** Solo lo que hace falta de `GET /theses` para contar la carga de cada persona. */
interface ThesisLite {
  id: string
  code: string
  title: string
  status: ThesisStatus
  student: { id: string }
  tutors: { id: string; role: string }[]
  jury: { id: string; role: string }[]
}

/** Expedientes cargados con la lista; el perfil de cada persona los usa para mostrar su relación. */
const thesesCache = ref<ThesisLite[]>([])

/** Tope de tesis por docente (el mismo que muestra el indicador «Docentes sin cupo»). */
const TUTOR_CAPACITY = 8

function toRow(u: UserApi, theses: ThesisLite[]): UserRow {
  const advising = theses.filter((t) => t.tutors.some((tutor) => tutor.id === u.id)).length
  const ownThesis = theses.filter((t) => t.student.id === u.id).length
  const isTutor = u.role === 'docente'

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    secondaryRoles: [],
    code: u.studentCode,
    area: u.area ?? '—',
    status: statusOf(u),
    load: isTutor ? advising : ownThesis,
    capacity: isTutor ? TUTOR_CAPACITY : null,
    lastAccess: u.lastAccessAt,
    createdAt: u.createdAt ?? null,
  }
}

async function loadUsers(silent = false) {
  if (!backendEnabled) return
  loading.value = !silent
  loadError.value = ''
  try {
    const [users, theses] = await Promise.all([
      api.get<UserApi[]>('/users').then((r) => r.data),
      listarTodo<ThesisLite>('/theses'),
    ])
    thesesCache.value = theses
    rows.value = users.map((u) => toRow(u, theses))
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'No se pudo cargar la lista de usuarios.')
  } finally {
    loading.value = false
  }
}

onMounted(() => loadUsers())

/** Aplica un cambio en el backend y refleja en la fila lo que este devolvió. */
interface UserPatch {
  name?: string
  role?: UserRole
  active?: boolean
  studentCode?: string
  area?: string
}

async function patchUser(row: UserRow, body: UserPatch): Promise<boolean> {
  if (!backendEnabled) {
    rows.value = rows.value.map((r) =>
      r.id === row.id
        ? {
            ...r,
            ...(body.name ? { name: body.name } : {}),
            ...(body.role ? { role: body.role } : {}),
            ...(body.studentCode ? { code: body.studentCode } : {}),
            ...(body.area ? { area: body.area } : {}),
            ...(body.active !== undefined ? { status: body.active ? 'activo' : 'inactivo' } : {}),
          }
        : r,
    )
    return true
  }
  try {
    const { data } = await api.patch<UserApi>(`/users/${row.id}`, body)
    rows.value = rows.value.map((r) =>
      r.id === row.id
        ? { ...r, name: data.name, role: data.role, status: statusOf(data), code: data.studentCode, area: data.area ?? '—' }
        : r,
    )
    // Cambiar de rol cambia qué cuenta como «carga» (tesis asesoradas o propia): se recalcula.
    if (body.role) void loadUsers(true)
    return true
  } catch (error) {
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error), icon: 'x-circle' })
    return false
  }
}

// ── Filtros y alcance ──────────────────────────────────────

type Scope = 'todos' | UserRole

const scopeMatchers: Record<Scope, (row: UserRow) => boolean> = {
  todos: () => true,
  universitario: (row) => row.role === 'universitario',
  docente: (row) => row.role === 'docente' || row.secondaryRoles.includes('docente'),
  jurado: (row) => row.role === 'jurado' || row.secondaryRoles.includes('jurado'),
  administrador: (row) => row.role === 'administrador' || row.secondaryRoles.includes('administrador'),
}

const scope = ref<Scope>('todos')
const search = ref('')
const status = ref<string | number | null>('')
const area = ref<string | number | null>('')

const tabs = computed<TabItem[]>(() =>
  (
    [
      ['todos', 'Todos', 'users'],
      ['universitario', 'Universitarios', 'graduation-cap'],
      ['docente', 'Docentes', 'user-check'],
      ['jurado', 'Jurado', 'scale'],
      ['administrador', 'Administración', 'shield-check'],
    ] as const
  ).map(([value, label, icon]) => ({
    value,
    label,
    icon,
    count: rows.value.filter(scopeMatchers[value]).length,
  })),
)

const statusOptions: SelectOption[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'activo', label: 'Activo' },
  { value: 'pendiente', label: 'Invitación pendiente' },
  { value: 'inactivo', label: 'Inactivo' },
]

const areaOptions = computed<SelectOption[]>(() => [
  { value: '', label: 'Todas las áreas' },
  ...[...new Set(rows.value.map((row) => row.area))].sort().map((value) => ({ value, label: value })),
])

const hasFilters = computed(() => Boolean(search.value || status.value || area.value))

function clearFilters() {
  search.value = ''
  status.value = ''
  area.value = ''
}

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()

  return rows.value.filter((row) => {
    if (!scopeMatchers[scope.value](row)) return false
    if (status.value && row.status !== status.value) return false
    if (area.value && row.area !== area.value) return false

    if (!term) return true
    return [row.name, row.email, row.code].some(
      (field) => field && field.toLowerCase().includes(term),
    )
  })
})

const page = ref(1)
const perPage = 8

const paged = computed(() => filtered.value.slice((page.value - 1) * perPage, page.value * perPage))

const selected = ref<(string | number)[]>([])

watch([scope, search, status, area], () => {
  page.value = 1
  selected.value = []
})

// ── Indicadores ────────────────────────────────────────────

const stats = computed(() => {
  const total = rows.value.length
  const active = rows.value.filter((row) => row.status === 'activo').length
  const pending = rows.value.filter((row) => row.status === 'pendiente').length
  const staff = rows.value.filter((row) => row.role !== 'universitario')
  const withoutQuota = staff.filter(
    (row) => row.capacity !== null && row.load >= row.capacity,
  ).length

  return [
    { label: 'Usuarios registrados', value: total, icon: 'users' as IconName, tone: 'primary' as const },
    { label: 'Cuentas activas', value: active, icon: 'check-circle' as IconName, tone: 'success' as const },
    {
      label: 'Invitaciones pendientes',
      value: pending,
      icon: 'mail' as IconName,
      tone: 'warning' as const,
      hint: pending ? 'Aún no inician sesión' : undefined,
    },
    {
      label: 'Docentes sin cupo',
      value: withoutQuota,
      icon: 'user-check' as IconName,
      tone: withoutQuota ? 'danger' as const : 'neutral' as const,
      hint: 'Tope de 8 tesis por docente',
    },
  ]
})

// ── Tabla ──────────────────────────────────────────────────

const columns: TableColumn[] = [
  { key: 'name', label: 'Usuario' },
  { key: 'role', label: 'Rol', width: '9.5rem' },
  { key: 'area', label: 'Área / código', width: '11rem', hideOnMobile: true },
  { key: 'status', label: 'Estado', width: '7.5rem' },
  { key: 'load', label: 'Carga', width: '8rem', hideOnMobile: true },
  { key: 'lastAccess', label: 'Último acceso', width: '8rem', align: 'right' },
  { key: 'actions', label: '', width: '3.5rem', align: 'right' },
]

const statusMeta: Record<AccountStatus, { label: string; tone: BadgeTone; icon: IconName }> = {
  activo: { label: 'Activo', tone: 'success', icon: 'check-circle' },
  pendiente: { label: 'Pendiente', tone: 'warning', icon: 'mail' },
  inactivo: { label: 'Inactivo', tone: 'outline', icon: 'lock' },
}

function loadTone(row: UserRow) {
  if (!row.capacity) return 'accent' as const
  const pct = (row.load / row.capacity) * 100
  if (pct >= 100) return 'danger' as const
  if (pct >= 85) return 'warning' as const
  return 'accent' as const
}

function rowMenu(row: UserRow): DropdownItem[] {
  const roleItems: DropdownItem[] = (Object.keys(roleMeta) as UserRole[])
    .filter((role) => role !== row.role)
    .map((role) => ({ label: roleMeta[role].label, icon: roleMeta[role].icon, value: `role:${role}` }))

  const items: DropdownItem[] = [{ header: 'Cambiar rol a' }, ...roleItems]

  if (!backendEnabled) {
    items.push(
      row.status === 'pendiente'
        ? { label: 'Reenviar invitación', icon: 'mail', value: 'resend' }
        : { label: 'Restablecer contraseña', icon: 'lock', value: 'reset' },
    )
  }
  items.push({ label: 'Editar código y área', icon: 'pencil', value: 'edit' })

  // Nadie puede quitarse el acceso a sí mismo desde aquí.
  if (!isCurrentUser(row)) {
    items.push(
      { divider: true },
      row.status === 'inactivo'
        ? { label: 'Activar cuenta', icon: 'check-circle', value: 'activate' }
        : { label: 'Desactivar cuenta', icon: 'x-circle', danger: true, value: 'deactivate' },
    )
  }
  return items
}

async function onRowAction(row: UserRow, item: DropdownItem) {
  const value = String(item.value ?? '')

  if (value.startsWith('role:')) {
    const role = value.slice(5) as UserRole
    if (await patchUser(row, { role })) {
      toast.success('Rol actualizado', {
        description: `${row.name} ahora es ${roleMeta[role].label.toLowerCase()}.`,
        icon: 'user-check',
      })
    }
    return
  }

  if (value === 'edit') {
    openEdit(row)
    return
  }

  if (value === 'resend') {
    toast.success('Invitación reenviada', { description: `Se envió un nuevo correo a ${row.email}.`, icon: 'mail' })
    return
  }

  if (value === 'activate' || value === 'deactivate') {
    const active = value === 'activate'
    if (await patchUser(row, { active })) {
      toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
        description: row.name,
        icon: active ? 'check-circle' : 'lock',
      })
    }
    return
  }

  notImplemented(item.label ?? 'Acción')
}

// ── Edición de código y área ───────────────────────────────

const STUDENT_CODE_FORMAT = /^\d{4}-\d{5}$/

const editOpen = ref(false)
const editTarget = ref<UserRow | null>(null)
const editCode = ref('')
const editArea = ref('')
const editSaving = ref(false)

function openEdit(row: UserRow) {
  editTarget.value = row
  editCode.value = row.code ?? ''
  editArea.value = row.area === '—' ? '' : row.area
  editOpen.value = true
}

const editCodeError = computed(() => {
  const code = editCode.value.trim()
  return code && !STUDENT_CODE_FORMAT.test(code) ? 'Usa el formato AAAA-NNNNN (ej. 2019-45088).' : ''
})

/** Solo se envía lo que cambió y no está vacío (el backend no admite borrar estos datos). */
const editPatch = computed<UserPatch>(() => {
  const row = editTarget.value
  if (!row) return {}
  const code = editCode.value.trim()
  const areaValue = editArea.value.trim()
  return {
    ...(code && code !== row.code ? { studentCode: code } : {}),
    ...(areaValue && areaValue !== row.area ? { area: areaValue } : {}),
  }
})

const canSaveEdit = computed(() => !editCodeError.value && Object.keys(editPatch.value).length > 0)

async function saveEdit() {
  const row = editTarget.value
  if (!row || !canSaveEdit.value) return
  editSaving.value = true
  const ok = await patchUser(row, editPatch.value)
  editSaving.value = false
  if (ok) {
    editOpen.value = false
    toast.success('Datos actualizados', { description: row.name, icon: 'check-circle' })
  }
}

// ── Perfil del usuario ─────────────────────────────────────

const profileOpen = ref(false)
const profileId = ref('')
const profileName = ref('')
const profileRole = ref<string | number | null>(null)
const profileCode = ref('')
const profileArea = ref('')
const profileSaving = ref(false)

/** Siempre la fila vigente: si se guarda un cambio, el perfil se actualiza solo. */
const profile = computed(() => rows.value.find((r) => r.id === profileId.value) ?? null)

function fillProfileForm(row: UserRow) {
  profileName.value = row.name
  profileRole.value = row.role
  profileCode.value = row.code ?? ''
  profileArea.value = row.area === '—' ? '' : row.area
}

function openProfile(row: UserRow) {
  profileId.value = row.id
  fillProfileForm(row)
  profileOpen.value = true
}

const tutorLabel: Record<string, string> = { asesor: 'Asesor', coasesor: 'Coasesor', metodologo: 'Metodólogo' }

/** Expedientes en los que participa esta persona, con su papel en cada uno. */
const profileTheses = computed(() => {
  const user = profile.value
  if (!user) return []
  return thesesCache.value.flatMap((t) => {
    const roles: string[] = []
    if (t.student.id === user.id) roles.push('Estudiante')
    const tutor = t.tutors.find((x) => x.id === user.id)
    if (tutor) roles.push(tutorLabel[tutor.role] ?? tutor.role)
    const juror = t.jury.find((x) => x.id === user.id)
    if (juror) roles.push(`Jurado (${juror.role})`)
    return roles.length ? [{ ...t, relation: roles.join(' · ') }] : []
  })
})

const profileCodeError = computed(() => {
  const code = profileCode.value.trim()
  return code && !STUDENT_CODE_FORMAT.test(code) ? 'Usa el formato AAAA-NNNNN (ej. 2019-45088).' : ''
})

/** Solo se envía lo que cambió; el backend no admite vaciar código ni área. */
const profilePatch = computed<UserPatch>(() => {
  const row = profile.value
  if (!row) return {}
  const name = profileName.value.trim()
  const code = profileCode.value.trim()
  const areaValue = profileArea.value.trim()
  return {
    ...(name.length >= 2 && name !== row.name ? { name } : {}),
    ...(profileRole.value && profileRole.value !== row.role ? { role: profileRole.value as UserRole } : {}),
    ...(code && code !== row.code ? { studentCode: code } : {}),
    ...(areaValue && areaValue !== row.area ? { area: areaValue } : {}),
  }
})

const canSaveProfile = computed(
  () => !profileCodeError.value && profileName.value.trim().length >= 2 && Object.keys(profilePatch.value).length > 0,
)

async function saveProfile() {
  const row = profile.value
  if (!row || !canSaveProfile.value || profileSaving.value) return
  profileSaving.value = true
  const ok = await patchUser(row, profilePatch.value)
  profileSaving.value = false
  if (ok) {
    const updated = profile.value
    if (updated) fillProfileForm(updated)
    toast.success('Perfil actualizado', { description: updated?.name ?? row.name, icon: 'check-circle' })
  }
}

async function toggleProfileActive() {
  const row = profile.value
  if (!row || isCurrentUser(row)) return
  const active = row.status === 'inactivo'
  if (await patchUser(row, { active })) {
    toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
      description: row.name,
      icon: active ? 'check-circle' : 'lock',
    })
  }
}

// ── Crear usuario (pre-registro) ───────────────────────────

const importOpen = ref(false)
const createOpen = ref(false)
const createSaving = ref(false)
const createName = ref('')
const createEmail = ref('')
const createRole = ref<string | number | null>('universitario')
const createCode = ref('')
const createArea = ref('')

const roleOptions: SelectOption[] = (Object.keys(roleMeta) as UserRole[]).map((role) => ({
  value: role,
  label: roleMeta[role].label,
}))

const createEmailError = computed(() => {
  const email = createEmail.value.trim()
  return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Escribe un correo válido.' : ''
})
const createCodeError = computed(() => {
  const code = createCode.value.trim()
  return code && !STUDENT_CODE_FORMAT.test(code) ? 'Usa el formato AAAA-NNNNN (ej. 2019-45088).' : ''
})

const canCreate = computed(
  () =>
    createName.value.trim().length >= 2 &&
    Boolean(createEmail.value.trim()) &&
    !createEmailError.value &&
    !createCodeError.value &&
    Boolean(createRole.value),
)

function openCreate() {
  createName.value = ''
  createEmail.value = ''
  createRole.value = 'universitario'
  createCode.value = ''
  createArea.value = ''
  createOpen.value = true
}

async function saveCreate() {
  if (!canCreate.value || createSaving.value) return
  const role = createRole.value as UserRole
  const name = createName.value.trim()
  const email = createEmail.value.trim().toLowerCase()
  const code = createCode.value.trim()
  const area = createArea.value.trim()

  if (!backendEnabled) {
    rows.value = [
      {
        id: `u-${Date.now()}`,
        name,
        email,
        role,
        secondaryRoles: [],
        code: code || null,
        area: area || '—',
        status: 'pendiente',
        load: 0,
        capacity: role === 'docente' ? TUTOR_CAPACITY : null,
        lastAccess: null,
      },
      ...rows.value,
    ]
  } else {
    createSaving.value = true
    try {
      await api.post('/users', {
        name,
        email,
        role,
        ...(code && role === 'universitario' ? { studentCode: code } : {}),
        ...(area ? { area } : {}),
      })
    } catch (error) {
      toast.error('No se pudo crear el usuario', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      createSaving.value = false
    }
    await loadUsers(true)
  }

  createOpen.value = false
  toast.success('Usuario creado', {
    description: `${name} entrará con ${email} y tendrá el rol de ${roleMeta[role].label.toLowerCase()}.`,
    icon: 'user-plus',
  })
}

async function bulkDeactivate() {
  const targets = rows.value.filter((r) => selected.value.includes(r.id) && !isCurrentUser(r))
  const results = await Promise.all(targets.map((r) => patchUser(r, { active: false })))
  const done = results.filter(Boolean).length
  if (done) {
    toast.warning('Cuentas desactivadas', { description: `${done} usuario(s) actualizado(s).`, icon: 'lock' })
  }
  selected.value = []
}

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Usuarios y roles' },
])

const exportMenu: DropdownItem[] = [
  { header: 'Descargar' },
  { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
  { label: 'Padrón completo (PDF)', icon: 'file-text', value: 'pdf' },
]

const accountLabel: Record<AccountStatus, string> = { activo: 'Activo', inactivo: 'Inactivo', pendiente: 'Sin ingresar' }

const exportColumns: ColumnaExport<UserRow>[] = [
  { titulo: 'Nombre', valor: (r) => r.name, ancho: 32 },
  { titulo: 'Correo', valor: (r) => r.email, ancho: 34 },
  { titulo: 'Rol', valor: (r) => roleMeta[r.role].label, ancho: 15 },
  { titulo: 'Código', valor: (r) => r.code ?? '', ancho: 14 },
  { titulo: 'Área', valor: (r) => r.area, ancho: 26 },
  { titulo: 'Estado', valor: (r) => accountLabel[r.status] ?? r.status, ancho: 13 },
  { titulo: 'Último ingreso', valor: (r) => (r.lastAccess ? formatDateTime(r.lastAccess) : 'Nunca'), ancho: 20 },
]

async function exportUsers(list: UserRow[], format: 'xlsx' | 'pdf') {
  if (!list.length) {
    toast.info('Nada que exportar', { description: 'No hay usuarios con los filtros actuales.' })
    return
  }
  if (format === 'xlsx') {
    try {
      await exportarXlsx('usuarios', 'Usuarios', exportColumns, list)
    } catch {
      toast.error('No se pudo generar el archivo')
    }
    return
  }
  const opened = imprimirDocumento({
    titulo: 'Padrón de usuarios',
    subtitulo: `${list.length} cuenta${list.length === 1 ? '' : 's'}`,
    columnas: ['Nombre', 'Correo', 'Rol', 'Código / Área', 'Estado'],
    filas: list.map((r) => [r.name, r.email, roleMeta[r.role].label, r.code ?? r.area, accountLabel[r.status] ?? r.status]),
  })
  if (!opened) toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes para imprimir.' })
}

function onExport(item: DropdownItem) {
  if (item.value === 'xlsx') exportUsers(filtered.value, 'xlsx')
  else if (item.value === 'pdf') exportUsers([...rows.value].sort((a, b) => a.name.localeCompare(b.name)), 'pdf')
}

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Usuarios y roles"
      description="Estudiantes, docentes y personal con acceso a SIGET, con su rol y estado de cuenta."
      icon="users"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
        <UiBadge tone="outline" icon="users">{{ rows.length }} usuarios</UiBadge>
      </template>

      <template #actions>
        <UiDropdown align="end" :items="exportMenu" label="Exportar" @select="onExport">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>

        <UiButton v-if="backendEnabled" variant="secondary" icon="upload" @click="importOpen = true">
          Importar estudiantes
        </UiButton>

        <UiButton icon="user-plus" @click="openCreate">Nuevo usuario</UiButton>
      </template>
    </UiPageHeader>

    <UiAlert v-if="loadError" tone="danger" title="No se pudo cargar">
      {{ loadError }}
      <template #actions>
        <UiButton size="sm" variant="secondary" icon="refresh-cw" @click="loadUsers()">Reintentar</UiButton>
      </template>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :icon="stat.icon"
        :tone="stat.tone"
        :hint="stat.hint"
      />
    </section>

    <!-- ── Filtros ──────────────────────────────────────── -->
    <UiCard padding="sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div class="lg:max-w-xs lg:flex-1">
          <UiInput
            v-model="search"
            placeholder="Buscar por nombre, correo o código…"
            icon="search"
            size="sm"
            clearable
          />
        </div>

        <div class="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <UiSelect v-model="status" :options="statusOptions" size="sm" icon="filter" />
          <UiSelect v-model="area" :options="areaOptions" size="sm" icon="tag" />
        </div>

        <UiButton
          v-if="hasFilters"
          variant="ghost"
          size="sm"
          icon="x"
          class="shrink-0"
          @click="clearFilters"
        >
          Limpiar
        </UiButton>
      </div>
    </UiCard>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

      <p class="shrink-0 text-[12.5px] text-text-muted">
        <span class="font-semibold tabular-nums text-text">{{ filtered.length }}</span>
        usuario{{ filtered.length === 1 ? '' : 's' }} según los filtros
      </p>
    </div>

    <!-- ── Selección múltiple ───────────────────────────── -->
    <Transition name="fade">
      <div
        v-if="selected.length"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-2.5"
      >
        <UiIcon name="list-checks" :size="16" class="text-accent-soft-fg" />
        <p class="flex-1 text-[13px] font-medium text-accent-soft-fg">
          {{ selected.length }} usuario{{ selected.length === 1 ? '' : 's' }} seleccionado{{
            selected.length === 1 ? '' : 's'
          }}
        </p>

        <UiButton size="xs" variant="secondary" icon="lock" @click="bulkDeactivate">
          Desactivar
        </UiButton>
        <UiButton size="xs" variant="secondary" icon="download" @click="exportUsers(rows.filter((r) => selected.includes(r.id)), 'xlsx')">
          Exportar
        </UiButton>
        <UiButton size="xs" variant="ghost" icon="x" @click="selected = []">
          Quitar selección
        </UiButton>
      </div>
    </Transition>

    <!-- ── Tabla ────────────────────────────────────────── -->
    <UiTable
      v-model:selected="selected"
      :columns="columns"
      :rows="paged"
      :loading="loading"
      selectable
      fixed
      min-width="68rem"
      @row-click="(row: UserRow) => openProfile(row)"
    >
      <template #cell-name="{ row }">
        <div class="flex items-center gap-2.5">
          <UiAvatar :name="row.name" size="sm" />
          <div class="min-w-0">
            <p class="flex items-center gap-1.5 truncate text-[13px] font-medium text-text">
              {{ row.name }}
              <UiBadge v-if="isCurrentUser(row)" tone="outline" size="sm">Tú</UiBadge>
            </p>
            <p class="truncate text-[11.5px] text-text-subtle">{{ row.email }}</p>
          </div>
        </div>
      </template>

      <template #cell-role="{ row }">
        <div class="flex flex-wrap items-center gap-1">
          <UiBadge :tone="roleMeta[row.role].tone" :icon="roleMeta[row.role].icon" size="sm">
            {{ roleMeta[row.role].label }}
          </UiBadge>
          <UiTooltip
            v-for="extra in row.secondaryRoles"
            :key="extra"
            :content="`También ${roleMeta[extra].label.toLowerCase()}`"
          >
            <UiBadge tone="outline" :icon="roleMeta[extra].icon" size="sm" class="size-5 justify-center px-0!" />
          </UiTooltip>
        </div>
      </template>

      <template #cell-area="{ row }">
        <p class="truncate text-[12.5px] text-text-muted">{{ row.area }}</p>
        <p v-if="row.code" class="font-mono text-[10.5px] text-text-subtle">{{ row.code }}</p>
      </template>

      <template #cell-status="{ row }">
        <UiBadge :tone="statusMeta[row.status].tone" :icon="statusMeta[row.status].icon" size="sm">
          {{ statusMeta[row.status].label }}
        </UiBadge>
      </template>

      <template #cell-load="{ row }">
        <div v-if="row.capacity" class="flex flex-col gap-1">
          <UiProgress :value="row.load" :max="row.capacity" size="xs" :tone="loadTone(row)" />
          <span class="text-[11px] tabular-nums text-text-muted">{{ row.load }} / {{ row.capacity }}</span>
        </div>
        <span v-else-if="row.role === 'universitario'" class="text-[11.5px] text-text-muted">
          1 expediente
        </span>
        <span v-else class="text-[11.5px] text-text-subtle">—</span>
      </template>

      <template #cell-lastAccess="{ row }">
        <span
          v-if="row.lastAccess"
          class="text-[12px] text-text-muted"
          :title="formatDateTime(row.lastAccess)"
        >
          {{ formatRelative(row.lastAccess) }}
        </span>
        <span v-else class="text-[11.5px] text-text-subtle">Sin acceso</span>
      </template>

      <template #cell-actions="{ row }">
        <div class="flex items-center justify-end" @click.stop>
          <UiDropdown align="end" :items="rowMenu(row)" label="Acciones de cuenta" @select="(item: DropdownItem) => onRowAction(row, item)">
            <template #trigger>
              <UiIconButton icon="more-vertical" label="Más acciones" size="sm" />
            </template>
          </UiDropdown>
        </div>
      </template>

      <template #empty>
        <UiEmptyState
          icon="search"
          title="Ningún usuario coincide"
          description="Prueba con otros filtros o limpia la búsqueda."
        >
          <UiButton v-if="hasFilters" size="sm" variant="secondary" icon="x" @click="clearFilters">
            Limpiar filtros
          </UiButton>
        </UiEmptyState>
      </template>

      <template #footer>
        <UiPagination v-model="page" :total="filtered.length" :per-page="perPage" />
      </template>
    </UiTable>

    <ImportEstudiantesModal v-model:open="importOpen" @done="loadUsers(true)" />

    <!-- ── Perfil del usuario ───────────────────────────── -->
    <UiDrawer v-model:open="profileOpen" title="Perfil de usuario" icon="user-check" size="md">
      <div v-if="profile" class="flex flex-col gap-6">
        <div class="flex items-center gap-3">
          <UiAvatar :name="profile.name" size="lg" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-[15px] font-semibold text-text">{{ profile.name }}</p>
            <p class="truncate text-[12.5px] text-text-muted">{{ profile.email }}</p>
            <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
              <UiBadge :tone="roleMeta[profile.role].tone" :icon="roleMeta[profile.role].icon" size="sm">
                {{ roleMeta[profile.role].label }}
              </UiBadge>
              <UiBadge :tone="statusMeta[profile.status].tone" :icon="statusMeta[profile.status].icon" size="sm">
                {{ statusMeta[profile.status].label }}
              </UiBadge>
              <UiBadge v-if="isCurrentUser(profile)" tone="primary" size="sm">Tú</UiBadge>
            </div>
          </div>
        </div>

        <dl class="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-2 p-3.5 text-[12.5px]">
          <div>
            <dt class="text-text-subtle">Último acceso</dt>
            <dd class="mt-0.5 font-medium text-text">
              {{ profile.lastAccess ? formatRelative(profile.lastAccess) : 'Sin acceso' }}
            </dd>
          </div>
          <div>
            <dt class="text-text-subtle">Cuenta creada</dt>
            <dd class="mt-0.5 font-medium text-text">
              {{ profile.createdAt ? formatDateTime(profile.createdAt) : '—' }}
            </dd>
          </div>
          <div v-if="profile.capacity">
            <dt class="text-text-subtle">Carga como asesor</dt>
            <dd class="mt-0.5 font-medium text-text">{{ profile.load }} / {{ profile.capacity }}</dd>
          </div>
        </dl>

        <section class="flex flex-col gap-4">
          <h3 class="text-[12px] font-semibold tracking-wide text-text-subtle uppercase">Datos</h3>
          <UiInput v-model="profileName" label="Nombre completo" required />
          <UiSelect
            v-model="profileRole"
            label="Rol"
            :options="roleOptions"
            :disabled="isCurrentUser(profile)"
            :hint="isCurrentUser(profile) ? 'No puedes cambiar tu propio rol.' : undefined"
          />
          <UiInput
            v-if="profileRole === 'universitario'"
            v-model="profileCode"
            label="Código universitario"
            placeholder="2019-45088"
            :error="profileCodeError"
          />
          <UiInput v-else v-model="profileArea" label="Área o especialidad" placeholder="Ingeniería de software" />
        </section>

        <section class="flex flex-col gap-3">
          <h3 class="text-[12px] font-semibold tracking-wide text-text-subtle uppercase">Expedientes</h3>
          <ul v-if="profileTheses.length" class="flex flex-col gap-2">
            <li
              v-for="t in profileTheses"
              :key="t.id"
              class="rounded-xl border border-border bg-surface-2 p-3"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[11px] font-semibold text-text-muted">{{ t.code }}</span>
                <UiStatusBadge :status="t.status" size="sm" />
              </div>
              <p class="mt-1 line-clamp-2 text-[12.5px] leading-snug text-text">{{ t.title }}</p>
              <p class="mt-1 text-[11.5px] text-text-subtle">{{ t.relation }}</p>
            </li>
          </ul>
          <p v-else class="text-[12.5px] text-text-muted">Todavía no participa en ningún expediente.</p>
        </section>
      </div>

      <template #footer>
        <UiButton
          v-if="profile && !isCurrentUser(profile)"
          :variant="profile.status === 'inactivo' ? 'secondary' : 'danger-soft'"
          :icon="profile.status === 'inactivo' ? 'check-circle' : 'lock'"
          @click="toggleProfileActive"
        >
          {{ profile.status === 'inactivo' ? 'Activar cuenta' : 'Desactivar cuenta' }}
        </UiButton>
        <span class="flex-1" />
        <UiButton variant="ghost" @click="profileOpen = false">Cerrar</UiButton>
        <UiButton icon="check" :loading="profileSaving" :disabled="!canSaveProfile" @click="saveProfile">
          Guardar cambios
        </UiButton>
      </template>
    </UiDrawer>

    <!-- ── Modal: nuevo usuario ─────────────────────────── -->
    <UiModal
      v-model:open="createOpen"
      title="Nuevo usuario"
      description="Registra a la persona con su rol. Al ingresar con este correo institucional, su cuenta quedará enlazada."
      icon="user-plus"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiInput v-model="createName" label="Nombre completo" required placeholder="Diego Mamani Peralta" />
        <UiInput
          v-model="createEmail"
          type="email"
          label="Correo institucional"
          required
          placeholder="nombre.apellido@sistemas.edu.bo"
          :error="createEmailError"
        />
        <UiSelect v-model="createRole" label="Rol" required :options="roleOptions" />
        <UiInput
          v-if="createRole === 'universitario'"
          v-model="createCode"
          label="Código universitario"
          placeholder="2019-45088"
          :error="createCodeError"
          hint="Formato AAAA-NNNNN. Opcional."
        />
        <UiInput
          v-if="createRole !== 'universitario'"
          v-model="createArea"
          label="Área o especialidad"
          placeholder="Ingeniería de software"
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="createOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="createSaving" :disabled="!canCreate" @click="saveCreate">
          Crear usuario
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Modal: editar código y área ──────────────────── -->
    <UiModal
      v-model:open="editOpen"
      title="Editar código y área"
      :description="editTarget ? editTarget.name : undefined"
      icon="pencil"
      size="sm"
    >
      <div class="flex flex-col gap-4">
        <UiInput
          v-model="editCode"
          label="Código universitario"
          placeholder="2019-45088"
          :error="editCodeError"
          hint="Formato AAAA-NNNNN. Déjalo vacío si no corresponde."
        />
        <UiInput v-model="editArea" label="Área o especialidad" placeholder="Ingeniería de software" />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="editOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="editSaving" :disabled="!canSaveEdit" @click="saveEdit">
          Guardar cambios
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
