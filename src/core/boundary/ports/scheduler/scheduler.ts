export interface Scheduler {
  now: () => number;
  schedule: (task: () => void, delay: number) => () => void;
  sleep: (duration: number, signal?: AbortSignal) => Promise<void>;
  waitForPaint: () => Promise<void>;
  requestFrame: (onFrame: (time: number) => void) => () => void;
}
