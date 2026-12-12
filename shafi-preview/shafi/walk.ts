export type MotionCurve = { times: number[]; z: number[]; duration: number; distance: number };
/** One authored +Z cycle with planted endpoints. Reject missing, sideways or cubic tracks. */
export function rootDistance(times: ArrayLike<number>, values: ArrayLike<number>, duration: number): MotionCurve | undefined {
  if (times.length < 2 || values.length !== times.length * 3 || !(duration > 0)) return;
  const x0 = values[0], z0 = values[2], t = Array.from(times);
  if (Math.abs(t[0]) > .001 || Math.abs(t.at(-1)! - duration) > .006) return;
  const z = t.map((_, i) => values[i * 3 + 2] - z0), distance = z.at(-1)!;
  if (!Number.isFinite(distance) || distance <= .001) return;
  for (let i = 0; i < t.length; i++) {
    if (!Number.isFinite(t[i]) || !Number.isFinite(z[i]) ||
      Math.abs(values[i * 3] - x0) > distance * .05 ||
      (i > 0 && (t[i] <= t[i - 1] || z[i] < z[i - 1] - .00002))) return;
  }
  return { times: t, z, duration, distance };
}
export function sampleDistance(c: MotionCurve, seconds: number): number {
  const t = Math.max(0, Math.min(c.duration, seconds));
  let lo = 0, hi = c.times.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (c.times[m] <= t) lo = m; else hi = m;
  }
  const u = (t - c.times[lo]) / (c.times[hi] - c.times[lo]);
  return c.z[lo] + (c.z[hi] - c.z[lo]) * Math.max(0, Math.min(1, u));
}
