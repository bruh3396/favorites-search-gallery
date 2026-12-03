import { History } from "@/core/boundary/ports/history/history";

export class BrowserHistory implements History {
  private usable = true;

  public readDepth(): number {
    return parseDepth(history.state);
  }

  public push(depth: number): void {
    if (!this.usable) {
      return;
    }

    try {
      history.pushState({ depth }, "");
    } catch {
      this.usable = false;
    }
  }

  public back(count: number): void {
    if (this.usable) {
      history.go(-count);
    }
  }

  public observePops(onPop: (depth: number) => void): () => void {
    const reportPop = (event: PopStateEvent): void => onPop(parseDepth(event.state));

    addEventListener("popstate", reportPop);
    return () => removeEventListener("popstate", reportPop);
  }
}

function parseDepth(state: unknown): number {
  return typeof state === "object" && state !== null && "depth" in state && typeof state.depth === "number" ? state.depth : 0;
}
