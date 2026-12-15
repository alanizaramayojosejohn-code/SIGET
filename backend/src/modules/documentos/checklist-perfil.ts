/**
 * Formulario de evaluación de un perfil (Taller de Graduación I). Cada miembro del tribunal valora
 * los componentes del perfil y cierra con «Tema aprobado» o «Rechazado».
 * El frontend tiene una copia de este catálogo en `models/checklist-perfil.ts`.
 */

export const VALORES_CHECKLIST = ['tiene', 'corregir', 'no_tiene'] as const;
export type ValorChecklist = (typeof VALORES_CHECKLIST)[number];

export interface ItemCatalogo {
  id: string;
  label: string;
  /** Grupo al que pertenece (solo para presentar), o `null` si va suelto. */
  grupo: string | null;
  /** Los ítems opcionales no exigen sugerencia cuando «no tiene». */
  opcional?: boolean;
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
];

export interface ItemChecklist {
  item: string;
  valor: ValorChecklist;
  sugerencia: string;
}

const MIN_SUGERENCIA = 3;

/**
 * Comprueba que el formulario esté completo: todos los componentes valorados una sola vez, y con
 * sugerencia cuando se pide corregir o falta el componente. Devuelve los ítems en el orden del
 * catálogo, o el motivo por el que se rechaza.
 */
export function validarChecklist(items: readonly ItemChecklist[]): { items: ItemChecklist[] } | { error: string } {
  const porId = new Map<string, ItemChecklist>();
  for (const it of items) {
    if (!CHECKLIST_PERFIL.some((c) => c.id === it.item)) return { error: `Componente desconocido: ${it.item}` };
    if (porId.has(it.item)) return { error: `El componente ${it.item} está repetido` };
    porId.set(it.item, it);
  }

  const ordenados: ItemChecklist[] = [];
  for (const c of CHECKLIST_PERFIL) {
    const it = porId.get(c.id);
    if (!it) return { error: `Falta valorar «${c.label}»` };
    const sugerencia = (it.sugerencia ?? '').trim();
    const exige = it.valor === 'corregir' || (it.valor === 'no_tiene' && !c.opcional);
    if (exige && sugerencia.length < MIN_SUGERENCIA) {
      return { error: `Indica qué corregir en «${c.label}»` };
    }
    ordenados.push({ item: c.id, valor: it.valor, sugerencia });
  }
  return { items: ordenados };
}

/** ¿Algún componente necesita atención (corregir o falta)? */
export const tieneObservaciones = (items: readonly ItemChecklist[]) =>
  items.some((i) => i.valor !== 'tiene');
