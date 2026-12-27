export type Rules = {
  currentMax: number;
  current: number;
  minimum: number;
  target: number;
};
const units = (points: number) => Math.round(points * 100);
export function evaluate(r: Rules, n: number, correct: number) {
  // Compare in integer hundredths, before display formatting. Never round a failing mark up.
  const finalMax = 10000 - units(r.currentMax),
    earned = finalMax * correct,
    current = units(r.current);
  const total = current * n + earned;
  const grade =
    earned < units(r.minimum) * n || total < 6000 * n
      ? 2
      : total < 7000 * n
        ? 3
        : total < 9000 * n
          ? 4
          : 5;
  function required(threshold: number) {
    const need = Math.max(units(r.minimum), threshold * 100 - current);
    return need > finalMax ? null : Math.ceil((need * n) / finalMax);
  }
  return {
    grade,
    pass: grade >= 3,
    finalMax: finalMax / 100,
    final: Math.floor(earned / n) / 100,
    sum: Math.floor(total / n) / 100,
    goals: [60, 70, 90].map(required),
  };
}
