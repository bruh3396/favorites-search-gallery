import { BitSet } from "@/core/domain/search/engines/bit/posting/bitset";

export interface Posting {
  readonly cardinality: number;
  toBitSet(size: number): BitSet;
  gather<T>(source: readonly T[]): T[];
  andInto(workingBitSet: BitSet): boolean;
  andNotInto(workingBitSet: BitSet): boolean;
  orInto(accumulatorBitSet: BitSet): void;
  orComplementInto(accumulatorBitSet: BitSet): void;
}
