import type { TableColumn } from '@/ui'

/** Estados de tesis que ya no necesitan asesor ni jurado. */
export const CERRADAS = ['aprobada', 'desaprobada', 'archivada']

// ── Tablas ─────────────────────────────────────────────────

export const advisorColumns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '10rem' },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante', width: '13rem', hideOnMobile: true },
  { key: 'registeredAt', label: 'Registrada', width: '8rem', align: 'right' },
  { key: 'actions', label: '', width: '7.5rem', align: 'right' },
]

export const juryColumns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '10rem' },
  { key: 'title', label: 'Tema' },
  { key: 'advisor', label: 'Asesor', width: '12rem', hideOnMobile: true },
  { key: 'stage', label: 'Documento', width: '7.5rem', align: 'right' },
  { key: 'actions', label: '', width: '7.5rem', align: 'right' },
]
