import { PositionArray } from "@/core/domain/search/engines/bit/posting/position_array";

const DE_BRUIJN_BIT_POSITION = new Int8Array([
  0, 1, 28, 2, 29, 14, 24, 3, 30, 22, 20, 15, 25, 17, 4, 8,
  31, 27, 13, 23, 21, 19, 16, 7, 26, 12, 18, 6, 11, 5, 10, 9
]);

export class BitSet {
  private readonly words: Uint32Array;

  constructor(public readonly size: number) {
    this.words = new Uint32Array((size + 31) >>> 5);
  }

  public set(position: number): void {
    this.words[position >>> 5] |= 1 << (position & 31);
  }

  public clear(position: number): void {
    this.words[position >>> 5] &= ~(1 << (position & 31));
  }

  public has(position: number): boolean {
    return (this.words[position >>> 5] & (1 << (position & 31))) !== 0;
  }

  public cardinality(): number {
    let cardinality = 0;

    for (const word of this.words) {
      cardinality += countBits(word);
    }
    return cardinality;
  }

  public countWithin(bitSet: BitSet): number {
    this.assertSameSize(bitSet);
    let count = 0;

    for (let i = 0; i < this.words.length; i += 1) {
      count += countBits(this.words[i] & bitSet.words[i]);
    }
    return count;
  }

  public firstWithin(bitSet: BitSet, excludedBitSet?: BitSet): number | undefined {
    this.assertSameSize(bitSet);

    if (excludedBitSet !== undefined) {
      this.assertSameSize(excludedBitSet);
    }

    for (let i = 0; i < this.words.length; i += 1) {
      const word = this.words[i] & bitSet.words[i] & ~(excludedBitSet?.words[i] ?? 0);

      if (word !== 0) {
        const lowestSetBit = (word & -word) >>> 0;
        return (i << 5) + DE_BRUIJN_BIT_POSITION[(lowestSetBit * 0x07_7C_B5_31) >>> 27];
      }
    }
    return undefined;
  }

  public markSeen(bitSet: BitSet, seenOnceBitSet: BitSet, seenTwiceBitSet: BitSet): void {
    this.assertSameSize(bitSet);
    this.assertSameSize(seenOnceBitSet);
    this.assertSameSize(seenTwiceBitSet);

    for (let i = 0; i < this.words.length; i += 1) {
      const word = this.words[i] & bitSet.words[i];

      seenTwiceBitSet.words[i] |= seenOnceBitSet.words[i] & word;
      seenOnceBitSet.words[i] |= word;
    }
  }

  public orInPlace(bitSet: BitSet): void {
    this.assertSameSize(bitSet);

    for (let i = 0; i < this.words.length; i += 1) {
      this.words[i] |= bitSet.words[i];
    }
  }

  public andInPlace(bitSet: BitSet): boolean {
    this.assertSameSize(bitSet);
    let remaining = 0;

    for (let i = 0; i < this.words.length; i += 1) {
      this.words[i] &= bitSet.words[i];
      remaining |= this.words[i];
    }
    return remaining === 0;
  }

  public andPositionsInPlace(positionArray: PositionArray): boolean {
    const survivors: number[] = [];
    let count = 0;

    for (const position of positionArray) {
      if (this.has(position)) {
        survivors[count] = position;
        count += 1;
      }
    }
    this.words.fill(0);

    for (let i = 0; i < count; i += 1) {
      this.set(survivors[i]);
    }
    return count === 0;
  }

  public andNotInPlace(bitSet: BitSet): boolean {
    this.assertSameSize(bitSet);
    let remaining = 0;

    for (let i = 0; i < this.words.length; i += 1) {
      this.words[i] &= ~bitSet.words[i];
      remaining |= this.words[i];
    }
    return remaining === 0;
  }

  public orComplementInPlace(bitSet: BitSet): this {
    this.assertSameSize(bitSet);

    for (let i = 0; i < this.words.length; i += 1) {
      this.words[i] |= ~bitSet.words[i];
    }
    this.clearHighBits();
    return this;
  }

  public clone(): BitSet {
    const bitSet = new BitSet(this.size);

    bitSet.words.set(this.words);
    return bitSet;
  }

  public fill(): void {
    this.words.fill(0xFF_FF_FF_FF);
    this.clearHighBits();
  }

  public isEmpty(): boolean {
    for (let i = 0; i < this.words.length; i += 1) {
      if (this.words[i] !== 0) {
        return false;
      }
    }
    return true;
  }

  public gather<T>(source: readonly T[]): T[] {
    const words = this.words;
    const result = new Array<T>(this.cardinality());
    let next = 0;

    for (let wordIndex = 0; wordIndex < words.length; wordIndex += 1) {
      let word = words[wordIndex];
      const base = wordIndex << 5;

      if (word === 0xFF_FF_FF_FF) {
        for (let i = 0; i < 32; i += 1) {
          result[next] = source[base + i];
          next += 1;
        }
        continue;
      }

      while (word !== 0) {
        const lowestSetBit = (word & -word) >>> 0;
        const bit = DE_BRUIJN_BIT_POSITION[(lowestSetBit * 0x07_7C_B5_31) >>> 27];

        result[next] = source[base + bit];
        next += 1;
        word &= word - 1;
      }
    }
    return result;
  }

  public positions(): number[] {
    const result = new Array<number>(this.cardinality());
    let next = 0;

    for (let wordIndex = 0; wordIndex < this.words.length; wordIndex += 1) {
      let word = this.words[wordIndex];
      const base = wordIndex << 5;

      while (word !== 0) {
        const lowestSetBit = (word & -word) >>> 0;
        const bit = DE_BRUIJN_BIT_POSITION[(lowestSetBit * 0x07_7C_B5_31) >>> 27];

        result[next] = base + bit;
        next += 1;
        word &= word - 1;
      }
    }
    return result;
  }

  private clearHighBits(): void {
    const remainder = this.size & 31;

    if (remainder !== 0 && this.words.length > 0) {
      this.words[this.words.length - 1] &= (1 << remainder) - 1;
    }
  }

  private assertSameSize(bitSet: BitSet): void {
    if (bitSet.size !== this.size) {
      throw new Error(`BitSet size mismatch: ${this.size} vs ${bitSet.size}`);
    }
  }
}

function countBits(word: number): number {
  let value = word - ((word >>> 1) & 0x55_55_55_55);

  value = (value & 0x33_33_33_33) + ((value >>> 2) & 0x33_33_33_33);
  value = (value + (value >>> 4)) & 0x0F_0F_0F_0F;
  return (value * 0x01_01_01_01) >>> 24;
}
