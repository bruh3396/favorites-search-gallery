import { BitSet } from "@/core/domain/search/engines/bit/posting/bitset";

export interface Posting {
  readonly cardinality: number;
  toBitSet(size: number): BitSet;
  countWithin(bitSet: BitSet): number;
  firstWithin(bitSet: BitSet, excludedBitSet?: BitSet): number | undefined;
  markSeen(bitSet: BitSet, seenOnceBitSet: BitSet, seenTwiceBitSet: BitSet): void;
  andInto(workingBitSet: BitSet): boolean;
  andNotInto(workingBitSet: BitSet): boolean;
  orInto(accumulatorBitSet: BitSet): void;
  orComplementInto(accumulatorBitSet: BitSet): void;
}
