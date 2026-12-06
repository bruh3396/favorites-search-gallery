export function estimateRemainingDuration(elapsed: number, settledCount: number, unsettledCount: number): number {
  return settledCount === 0 ? Infinity : elapsed / settledCount * unsettledCount;
}
