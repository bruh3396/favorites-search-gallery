export interface History {
  readDepth: () => number;
  push: (depth: number) => void;
  back: (count: number) => void;
  observePops: (onPop: (depth: number) => void) => () => void;
}
