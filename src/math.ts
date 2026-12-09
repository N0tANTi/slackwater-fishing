export const FPS = 30;
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const smooth = (n: number) => {
  const t = clamp(n, 0, 1);
  return t * t * (3 - 2 * t);
};
