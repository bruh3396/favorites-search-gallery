import { Readable, Signal, computed } from "@/core/utils/reactive/signal";

export class UndoStack<T> {
  public readonly size: Readable<number>;
  private readonly states = new Signal<readonly T[]>([]);

  constructor() {
    this.size = computed(() => this.states.value.length);
  }

  public push(state: T): void {
    this.states.value = [...this.states.peek(), state];
  }

  public pop(): T | undefined {
    const currentStates = this.states.peek();

    if (currentStates.length === 0) {
      return undefined;
    }
    this.states.value = currentStates.slice(0, -1);
    return currentStates.at(-1);
  }

  public unwind(): T | undefined {
    const currentStates = this.states.peek();

    this.states.value = [];
    return currentStates[0];
  }
}
