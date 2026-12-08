import { RandomSource } from "@/core/utils/random/random_source";

export class BrowserRandomSource implements RandomSource {
  public next(): number {
    return Math.random();
  }
}
