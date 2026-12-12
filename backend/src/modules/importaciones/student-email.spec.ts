import { studentEmailLocal } from './student-email.js';

describe('studentEmailLocal', () => {
  it('usa el primer nombre y el primer apellido', () => {
    expect(studentEmailLocal('Diego Andrés', 'Mamani Peralta')).toBe('diego.mamani');
  });

  it('quita tildes y la eñe', () => {
    expect(studentEmailLocal('Ángel', 'Muñoz Núñez')).toBe('angel.munoz');
  });

  it('une las partículas del apellido', () => {
    expect(studentEmailLocal('María', 'de la Cruz Quispe')).toBe('maria.delacruz');
    expect(studentEmailLocal('Luis', 'Del Río')).toBe('luis.delrio');
  });

  it('devuelve vacío si falta el nombre o el apellido', () => {
    expect(studentEmailLocal('', 'Quispe')).toBe('');
    expect(studentEmailLocal('Ana', '  ')).toBe('');
    expect(studentEmailLocal('123', 'Quispe')).toBe('');
  });
});
