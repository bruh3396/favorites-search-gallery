const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export function describeTimeLeft(timeLeft: number | null): string {
  if (timeLeft === null) {
    return "…";
  }

  if (timeLeft >= HOUR) {
    return `~${Math.round(timeLeft / HOUR)}h`;
  }

  if (timeLeft >= MINUTE) {
    return `~${Math.round(timeLeft / MINUTE)}m`;
  }
  return `~${Math.max(1, Math.round(timeLeft / SECOND))}s`;
}
