import { isComplete, outcomeOf, partialScore, RUBRIC } from './rubric.js';

describe('rúbrica', () => {
  it('los pesos suman 100', () => {
    expect(RUBRIC.reduce((s, c) => s + c.weight, 0)).toBe(100);
  });

  it('promedia ponderado sobre los criterios calificados', () => {
    expect(partialScore({})).toBeNull();
    expect(partialScore({ c1: 10 })).toBe(10);
    // (15·20 + 14·20) / 40 = 14.5
    expect(partialScore({ c1: 15, c2: 14 })).toBe(14.5);
    // (16·20 + 15·20 + 16·25 + 15·25 + 14·10) / 100 = 15.35 → 15.4 (redondeo a 1 decimal)
    expect(partialScore({ c1: 16, c2: 15, c3: 16, c4: 15, c5: 14 })).toBe(15.4);
  });

  it('detecta cuándo están todos los criterios', () => {
    expect(isComplete({ c1: 1, c2: 1, c3: 1, c4: 1 })).toBe(false);
    expect(isComplete({ c1: 1, c2: 1, c3: 1, c4: 1, c5: 0 })).toBe(true);
  });

  it('decide el resultado de la tesis según los tres dictámenes', () => {
    expect(outcomeOf(['aprobado', 'aprobado', 'aprobado'])).toBe('sustentacion');
    expect(outcomeOf(['aprobado', 'observado', 'aprobado'])).toBe('observada');
    expect(outcomeOf(['aprobado', 'desaprobado', 'aprobado'])).toBe('observada');
    expect(outcomeOf(['desaprobado', 'desaprobado', 'aprobado'])).toBe('desaprobada');
    expect(outcomeOf(['desaprobado', 'desaprobado', 'desaprobado'])).toBe('desaprobada');
    expect(outcomeOf(['observado', 'observado', 'observado'])).toBe('observada');
  });
});
