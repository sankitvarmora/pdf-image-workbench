/**
 * How many workers may do heavy work at the same time. Each needs a processor of its own, and
 * about 200 MB for its engine.
 */
export function workersAtOnce(): number {
  // Only some browsers say how much memory there is.
  const { hardwareConcurrency = 2, deviceMemory = 4 } = navigator as Partial<
    Navigator & { deviceMemory: number }
  >;
  return Math.max(
    1,
    Math.min(4, Math.floor(hardwareConcurrency / 2), Math.floor(deviceMemory / 2)),
  );
}
