import { BitSet } from "@/core/domain/search/engines/bit/posting/bitset";
import { PositionArray } from "@/core/domain/search/engines/bit/posting/position_array";
import { Posting } from "@/core/domain/search/engines/bit/posting/posting";

export class SparsePosting implements Posting {
  constructor(private readonly positionArray: PositionArray) { }

  public get cardinality(): number {
    return this.positionArray.length;
  }

  public toBitSet(size: number): BitSet {
    const workingBitSet = new BitSet(size);

    for (const position of this.positionArray) {
      workingBitSet.set(position);
    }
    return workingBitSet;
  }

  public countWithin(bitSet: BitSet): number {
    const positionArray = this.positionArray;
    let count = 0;

    for (let i = 0; i < positionArray.length; i += 1) {
      if (bitSet.has(positionArray[i])) {
        count += 1;
      }
    }
    return count;
  }

  public firstWithin(bitSet: BitSet, excludedBitSet?: BitSet): number | undefined {
    const positionArray = this.positionArray;
    let firstPosition: number | undefined;

    for (let i = 0; i < positionArray.length; i += 1) {
      const position = positionArray[i];

      if (bitSet.has(position) && excludedBitSet?.has(position) !== true && (firstPosition === undefined || position < firstPosition)) {
        firstPosition = position;
      }
    }
    return firstPosition;
  }

  public markSeen(bitSet: BitSet, seenOnceBitSet: BitSet, seenTwiceBitSet: BitSet): void {
    const positionArray = this.positionArray;

    for (let i = 0; i < positionArray.length; i += 1) {
      const position = positionArray[i];

      if (!bitSet.has(position)) {
        continue;
      }

      if (seenOnceBitSet.has(position)) {
        seenTwiceBitSet.set(position);
      } else {
        seenOnceBitSet.set(position);
      }
    }
  }

  public andInto(workingBitSet: BitSet): boolean {
    return workingBitSet.andPositionsInPlace(this.positionArray);
  }

  public andNotInto(workingBitSet: BitSet): boolean {
    for (const position of this.positionArray) {
      workingBitSet.clear(position);
    }
    return workingBitSet.isEmpty();
  }

  public orInto(accumulatorBitSet: BitSet): void {
    for (const position of this.positionArray) {
      accumulatorBitSet.set(position);
    }
  }

  public orComplementInto(accumulatorBitSet: BitSet): void {
    const zerosAtPositions: number[] = [];

    for (const position of this.positionArray) {
      if (!accumulatorBitSet.has(position)) {
        zerosAtPositions.push(position);
      }
    }
    accumulatorBitSet.fill();

    for (const position of zerosAtPositions) {
      accumulatorBitSet.clear(position);
    }
  }
}
