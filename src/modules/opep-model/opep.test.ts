import { describe, expect, it } from 'vitest';
import data from '../../data/dickeya.json';
import { runModel, validateInputs, type ModelInputs } from './opep';
import type { UncertaintyLabel } from './tables';

// Expected values are the cached results stored in the Dickeya workbook
// (Result - US mitigation / Result - Unmitigated / 95% CI sheets).
const inputs: ModelInputs = Object.fromEntries(
  data.questions.map((q) => [
    q.id,
    { answer: q.cleared.answer, uncertainty: q.cleared.uncertainty as UncertaintyLabel, altI: q.cleared.altI, altII: q.cleared.altII },
  ]),
);

describe('OPEP model reproduces the Dickeya fangzhongdai workbook', () => {
  const r = runModel(inputs, { seed: 1 });

  it('deterministic scores', () => {
    expect(r.missing).toEqual([]);
    expect(r.mitigated.pestDamage).toBe(69);
    expect(r.mitigated.researchManagement).toBe(-5);
    expect(r.mitigated.rawScoreSum).toBe(64);
    expect(r.mitigated.usConditions).toBe(0);
    expect(r.mitigated.riskScore).toBeCloseTo(4.27547072, 8);
  });

  it('ordinal logistic probabilities and category', () => {
    expect(r.mitigated.probs.low).toBeCloseTo(0.059200463122784916, 12);
    expect(r.mitigated.probs.moderate).toBeCloseTo(0.44868520296611747, 12);
    expect(r.mitigated.probs.high).toBeCloseTo(0.4921143339110976, 12);
    expect(r.mitigated.categoryName).toBe('High Impact Pest');
    expect(r.unmitigated.categoryName).toBe('High Impact Pest');
  });

  it('overall uncertainty', () => {
    expect(r.mitigated.overallUncertainty).toBeCloseTo(0.08042105263157884, 12);
    expect(r.unmitigated.overallUncertainty).toBeCloseTo(0.07356249999999986, 12);
    expect(r.mitigated.assessmentUncertainty).toBe('Low');
  });

  it('workbook-compatible Monte Carlo matches the workbook run', () => {
    // Workbook (one RAND() realisation): mean sum 64.71 / 67.80, median 4.342,
    // 2.5th pct 3.207, 97.5th pct 5.478, 95% CI for P(high) 25.0% – 76.3%.
    const c = runModel(inputs, { seed: 1, workbookCompat: true });
    expect(Math.abs(c.mitigated.simulation.meanSum - 64.71)).toBeLessThan(1);
    expect(Math.abs(c.unmitigated.simulation.meanSum - 67.8)).toBeLessThan(1);
    expect(c.mitigated.simulation.median).toBeCloseTo(4.342, 0);
    const p = Object.fromEntries(c.mitigated.simulation.percentiles.map((x) => [x.p, x.value]));
    expect(Math.abs(p[0.025] - 3.207)).toBeLessThan(0.2);
    expect(Math.abs(p[0.975] - 5.478)).toBeLessThan(0.2);
    expect(Math.abs(c.mitigated.highProbCI!.low - 0.2497)).toBeLessThan(0.05);
    expect(Math.abs(c.mitigated.highProbCI!.high - 0.7633)).toBeLessThan(0.05);
  });

  it('RM3 fix: Monte Carlo uses the RM3 table (2 points lower for answer b)', () => {
    const c = runModel(inputs, { seed: 1, workbookCompat: true });
    const diff = c.mitigated.simulation.meanSum - r.mitigated.simulation.meanSum;
    // RM3 = b (negl): workbook MC scores 2 (D9a table), fixed MC scores 0.
    expect(diff).toBeGreaterThan(1.9);
    expect(diff).toBeLessThan(2.1);
    // Deterministic results are identical.
    expect(c.mitigated.probs).toEqual(r.mitigated.probs);
  });

  it('is reproducible for a fixed seed', () => {
    expect(runModel(inputs, { seed: 1 }).mitigated.simulation.percentiles).toEqual(r.mitigated.simulation.percentiles);
  });

  it('validates inputs', () => {
    expect(validateInputs(inputs)).toEqual([]);
    const bad = { ...inputs, D4: { ...inputs.D4, uncertainty: 'max' as const } };
    expect(validateInputs(bad).map((i) => i.id)).toEqual(['D4']);
  });
});
