import { parteLocalCorreoEstudiante } from './correo-estudiante.js';

describe('studentEmailLocal', () => {
  it('usa el primer nombre y el primer apellido', () => {
    expect(parteLocalCorreoEstudiante('Diego Andrés', 'Mamani Peralta')).toBe('diego.mamani');
  });

  it('quita tildes y la eñe', () => {
    expect(parteLocalCorreoEstudiante('Ángel', 'Muñoz Núñez')).toBe('angel.munoz');
  });

  it('une las partículas del apellido', () => {
    expect(parteLocalCorreoEstudiante('María', 'de la Cruz Quispe')).toBe('maria.delacruz');
    expect(parteLocalCorreoEstudiante('Luis', 'Del Río')).toBe('luis.delrio');
  });

  it('devuelve vacío si falta el nombre o el apellido', () => {
    expect(parteLocalCorreoEstudiante('', 'Quispe')).toBe('');
    expect(parteLocalCorreoEstudiante('Ana', '  ')).toBe('');
    expect(parteLocalCorreoEstudiante('123', 'Quispe')).toBe('');
  });
});
