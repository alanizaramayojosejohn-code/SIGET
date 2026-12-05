import { computed, ref, watch } from 'vue'
import type { ColumnaExport } from '@/lib/exportar'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useListado } from '@/composables/useListado'
import { useExportar } from '@/composables/useExportar'
import { useAuthStore } from '@/stores/auth'
import { actualizarUsuario, crearUsuario, listarUsuarios } from '@/services/usuarios.service'
import { listarTesis } from '@/services/tesis.service'
import {
  formatDateTime,
  roleMeta,
  useToast,
  type BadgeTone,
  type Crumb,
  type DropdownItem,
  type IconName,
  type SelectOption,
  type TabItem,
  type TableColumn,
} from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { AccountStatus, UserApi, UserPatch, UserRow } from '@/models/vistas.model'

/** Tope de tesis por docente (el mismo que muestra el indicador «Docentes sin cupo»). */
const TUTOR_CAPACITY = 8
const STUDENT_CODE_FORMAT = /^\d{4}-\d{5}$/

/** «Tú» se decide por el id de la sesión. */
function statusOf(u: Pick<UserApi, 'active' | 'firebaseUid'>): AccountStatus {
  if (!u.active) return 'inactivo'
  return u.firebaseUid === null ? 'pendiente' : 'activo'
}

/**
 * Pantalla «Usuarios y roles»: carga de usuarios con su carga docente, filtros por rol,
 * estado y área, edición de perfil, alta de usuarios, exportaciones y desactivación masiva.
 */
export function useUsuarios() {
  const toast = useToast()
  const auth = useAuthStore()
  const { xlsx, imprimir } = useExportar()

  function isCurrentUser(row: { id: string }) {
    return row.id === auth.user?.id
  }

  // ── Usuarios ───────────────────────────────────────────────

  /** Expedientes cargados con la lista; el perfil de cada persona los usa para mostrar su relación. */
  const thesesCache = ref<TesisApiCompleta[]>([])

  function toRow(u: UserApi, theses: TesisApiCompleta[]): UserRow {
    const advising = theses.filter((t) => t.tutores.some((tutor) => tutor.id === u.id)).length
    const ownThesis = theses.filter((t) => t.estudiante.id === u.id).length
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
  const status = ref<string | number | null>('')
  const area = ref<string | number | null>('')

  const listado = useListado<UserRow>({
    cargar: async () => {
      const [users, theses] = await Promise.all([listarUsuarios(), listarTesis()])
      thesesCache.value = theses
      return users.map((u) => toRow(u, theses))
    },
    coincide: (row, termino) =>
      [row.name, row.email, row.code].some((field) => field && field.toLowerCase().includes(termino)),
    filtrar: () => (row) =>
      scopeMatchers[scope.value](row) &&
      (!status.value || row.status === status.value) &&
      (!area.value || row.area === area.value),
    porPagina: 8,
    mensajeError: 'No se pudo cargar la lista de usuarios.',
  })

  const {
    items: rows,
    cargando: loading,
    error: loadError,
    busqueda: search,
    pagina: page,
    porPagina: perPage,
    filtrados: filtered,
    paginados: paged,
    cargar: loadUsers,
  } = listado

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

  const selected = ref<(string | number)[]>([])

  watch([scope, status, area], () => {
    page.value = 1
    selected.value = []
  })

  watch(search, () => {
    selected.value = []
  })

  // ── Indicadores ────────────────────────────────────────────

  const stats = computed(() => {
    const total = rows.value.length
    const active = rows.value.filter((row) => row.status === 'activo').length
    const pending = rows.value.filter((row) => row.status === 'pendiente').length
    const staff = rows.value.filter((row) => row.role !== 'universitario')
    const withoutQuota = staff.filter((row) => row.capacity !== null && row.load >= row.capacity).length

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

  // ── Acciones sobre una fila ────────────────────────────────

  async function patchUser(row: UserRow, body: UserPatch): Promise<boolean> {
    try {
      const data = await actualizarUsuario(row.id, body)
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

  function rowMenu(row: UserRow): DropdownItem[] {
    const roleItems: DropdownItem[] = (Object.keys(roleMeta) as UserRole[])
      .filter((role) => role !== row.role)
      .map((role) => ({ label: roleMeta[role].label, icon: roleMeta[role].icon, value: `role:${role}` }))

    const items: DropdownItem[] = [{ header: 'Cambiar rol a' }, ...roleItems]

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

    if (value === 'activate' || value === 'deactivate') {
      const active = value === 'activate'
      if (await patchUser(row, { active })) {
        toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
          description: row.name,
          icon: active ? 'check-circle' : 'lock',
        })
      }
    }
  }

  // ── Edición de código y área ───────────────────────────────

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
      if (t.estudiante.id === user.id) roles.push('Estudiante')
      const tutor = t.tutores.find((x) => x.id === user.id)
      if (tutor) roles.push(tutorLabel[tutor.rol] ?? tutor.rol)
      const juror = t.jurado.find((x) => x.id === user.id)
      if (juror) roles.push(`Jurado (${juror.rol})`)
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

    createSaving.value = true
    try {
      await crearUsuario({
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

  // ── Exportaciones ──────────────────────────────────────────

  const exportMenu: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
    { label: 'Padrón completo (PDF)', icon: 'file-text', value: 'pdf' },
  ]

  const accountLabel: Record<AccountStatus, string> = {
    activo: 'Activo',
    inactivo: 'Inactivo',
    pendiente: 'Sin ingresar',
  }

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
      await xlsx('usuarios', 'Usuarios', exportColumns, list)
      return
    }
    imprimir({
      titulo: 'Padrón de usuarios',
      subtitulo: `${list.length} cuenta${list.length === 1 ? '' : 's'}`,
      columnas: ['Nombre', 'Correo', 'Rol', 'Código / Área', 'Estado'],
      filas: list.map((r) => [r.name, r.email, roleMeta[r.role].label, r.code ?? r.area, accountLabel[r.status] ?? r.status]),
    })
  }

  function onExport(item: DropdownItem) {
    if (item.value === 'xlsx') exportUsers(filtered.value, 'xlsx')
    else if (item.value === 'pdf') exportUsers([...rows.value].sort((a, b) => a.name.localeCompare(b.name)), 'pdf')
  }

  // ── Migas de pan ───────────────────────────────────────────

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Usuarios y roles' },
  ])

  return {
    // lista
    rows,
    loading,
    loadError,
    loadUsers,
    // filtros
    scope,
    search,
    status,
    area,
    tabs,
    statusOptions,
    areaOptions,
    hasFilters,
    clearFilters,
    filtered,
    page,
    perPage,
    paged,
    selected,
    // indicadores y tabla
    stats,
    columns,
    statusMeta,
    loadTone,
    isCurrentUser,
    // acciones
    rowMenu,
    onRowAction,
    bulkDeactivate,
    // edición
    editOpen,
    editTarget,
    editCode,
    editArea,
    editCodeError,
    editSaving,
    canSaveEdit,
    saveEdit,
    // perfil
    profileOpen,
    profile,
    profileTheses,
    profileName,
    profileRole,
    profileCode,
    profileArea,
    profileCodeError,
    profileSaving,
    canSaveProfile,
    openProfile,
    saveProfile,
    toggleProfileActive,
    // alta
    importOpen,
    createOpen,
    createSaving,
    createName,
    createEmail,
    createRole,
    createCode,
    createArea,
    roleOptions,
    createEmailError,
    createCodeError,
    canCreate,
    openCreate,
    saveCreate,
    // exportaciones
    exportMenu,
    exportUsers,
    onExport,
    // navegación
    crumbs,
  }
}
