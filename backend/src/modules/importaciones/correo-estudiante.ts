/** Palabras que forman parte del apellido junto con la siguiente («de la Cruz» → «delacruz»). */
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'san', 'santa', 'y']);

/** Minúsculas, sin tildes y solo letras: «Ángel» → «angel», «Muñoz» → «munoz». */
export function simplificar(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/** Primer apellido, uniendo las partículas que lo preceden. */
function primerApellido(surnames: string[]): string {
  let result = '';
  for (const word of surnames) {
    result += simplificar(word);
    if (!PARTICULAS.has(word.toLowerCase())) break;
  }
  return result;
}

/** Parte local del correo: «nombre.apellido» con el primer nombre y el primer apellido. */
export function parteLocalCorreoEstudiante(nombres: string, apellidos: string): string {
  const first = simplificar(nombres.trim().split(/\s+/)[0] ?? '');
  const surname = primerApellido(apellidos.trim().split(/\s+/).filter(Boolean));
  return first && surname ? `${first}.${surname}` : '';
}
