/**
 * Formulario de evaluación de un perfil (Taller de Graduación I): copia del catálogo del backend
 * (`backend/src/modules/documentos/checklist-perfil.ts`). Si cambia uno, cambia el otro.
 */

export type ValorChecklist = 'tiene' | 'corregir' | 'no_tiene'

export interface ItemChecklistApi {
  item: string
  valor: ValorChecklist
  sugerencia: string
}

export interface ItemCatalogo {
  id: string
  label: string
  /** Grupo al que pertenece (solo para presentar), o `null` si va suelto. */
  grupo: string | null
  opcional?: boolean
}

export const CHECKLIST_PERFIL: readonly ItemCatalogo[] = [
  { id: 'indice_general', label: 'Índice general', grupo: null },
  { id: 'introduccion', label: 'Introducción o presentación', grupo: null },
  { id: 'institucion_teorico', label: 'Institucional y teórico-conceptuales', grupo: 'Antecedentes' },
  { id: 'trabajos_desarrollados', label: 'Trabajos desarrollados', grupo: 'Antecedentes' },
  { id: 'informacion_documental', label: 'Información documental y estadística', grupo: 'Antecedentes' },
  { id: 'situacion_problemica', label: 'Situación problemática (identificación del problema)', grupo: null },
  { id: 'planteamiento_problema', label: 'Planteamiento del problema', grupo: null },
  { id: 'objeto_estudio', label: 'Objeto de estudio', grupo: null },
  { id: 'objetivo_general', label: 'Objetivo general', grupo: 'Objetivos' },
  { id: 'objetivos_especificos', label: 'Objetivos específicos', grupo: 'Objetivos' },
  { id: 'campo_accion', label: 'Campo de acción', grupo: null },
  { id: 'hipotesis', label: 'Hipótesis', grupo: null },
  { id: 'criterio_hipotesis', label: 'Criterio de evaluación de la hipótesis', grupo: null },
  { id: 'just_tecnica', label: 'Técnica', grupo: 'Justificaciones' },
  { id: 'just_economica', label: 'Económica (opcional)', grupo: 'Justificaciones', opcional: true },
  { id: 'just_social', label: 'Social (opcional)', grupo: 'Justificaciones', opcional: true },
  { id: 'alcances', label: 'Alcances', grupo: null },
  { id: 'limitaciones', label: 'Limitaciones', grupo: null },
  { id: 'aporte_teorico', label: 'Teórico', grupo: 'Aportes' },
  { id: 'aporte_practico', label: 'Práctico', grupo: 'Aportes' },
  { id: 'aporte_academico', label: 'Académico', grupo: 'Aportes' },
  { id: 'ingenieria_proyecto', label: 'Ingeniería de proyecto', grupo: null },
  { id: 'cronograma_desarrollo', label: 'Cronograma de desarrollo', grupo: null },
  { id: 'indice_tentativo', label: 'Índice tentativo', grupo: null },
  { id: 'bibliografia', label: 'Bibliografía', grupo: null },
  { id: 'anexos', label: 'Anexos', grupo: null },
]

export const valorChecklistMeta: Record<ValorChecklist, { label: string; tono: 'success' | 'warning' | 'danger' }> = {
  tiene: { label: 'Tiene', tono: 'success' },
  corregir: { label: 'Corregir', tono: 'warning' },
  no_tiene: { label: 'No tiene', tono: 'danger' },
}

export const etiquetaItem = (id: string) => CHECKLIST_PERFIL.find((c) => c.id === id)?.label ?? id

/** Nombre completo del componente, con su grupo («Objetivos · Objetivo general»). */
export function nombreItem(id: string) {
  const c = CHECKLIST_PERFIL.find((x) => x.id === id)
  if (!c) return id
  return c.grupo ? `${c.grupo} · ${c.label}` : c.label
}

/** Componentes que necesitan atención (corregir o faltan), en el orden del formulario. */
export const itemsConObservacion = (items: readonly ItemChecklistApi[] | null | undefined) =>
  (items ?? []).filter((i) => i.valor !== 'tiene')

const MIN_SUGERENCIA = 3

/** ¿Este componente exige una sugerencia con la valoración que tiene? */
export function exigeSugerencia(id: string, valor: ValorChecklist | null) {
  if (valor === 'corregir') return true
  return valor === 'no_tiene' && !CHECKLIST_PERFIL.find((c) => c.id === id)?.opcional
}

export const sugerenciaValida = (texto: string) => texto.trim().length >= MIN_SUGERENCIA
