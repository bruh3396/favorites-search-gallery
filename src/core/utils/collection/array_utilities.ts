import { getNeighborhoodValues } from "@/core/utils/number/neighborhood";
import { hashInt } from "@/core/utils/number/number_utilities";

const DIGIT_BITS = 11;
const DIGIT_COUNT = 1 << DIGIT_BITS;
const DIGIT_MASK = DIGIT_COUNT - 1;
const KEY_BITS = 32;

export function isIndexInBounds<V>(array: readonly V[], index: number): boolean {
  return index >= 0 && index < array.length;
}

export function haveSameItems<V>(a: readonly V[], b: readonly V[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

export function findFirstIndexWhere(length: number, satisfiedAt: (index: number) => boolean): number {
  let low = 0;
  let high = length;

  while (low < high) {
    const mid = (low + high) >>> 1;

    if (satisfiedAt(mid)) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low;
}

export function getItemsAround<V>(array: readonly V[], startIndex: number, limit: number): V[] {
  return getNeighborhoodValues(startIndex, limit, { isInBounds: index => isIndexInBounds(array, index), at: index => array[index] });
}

export function getWrappedItemsAround<V>(array: readonly V[], startIndex: number, limit: number): V[] {
  if (!isIndexInBounds(array, startIndex) || limit === 0) {
    return [];
  }
  const result = [array[startIndex]];
  let i = 1;

  while (result.length < limit && result.length < array.length) {
    const leftIndex = (startIndex - i + array.length) % array.length;
    const rightIndex = (startIndex + i) % array.length;

    result.push(array[leftIndex]);

    if (result.length < limit && result.length < array.length) {
      result.push(array[rightIndex]);
    }

    i += 1;
  }
  return result;
}

export function shuffleDeterministically<T>(list: readonly T[], seed: number, getKey: (item: T) => number): T[] {
  const indexBits = Math.max(1, Math.ceil(Math.log2(list.length + 1)));
  const indexScale = 2 ** indexBits;
  const rankScale = 2 ** Math.max(0, 32 + indexBits - 53);
  const packed = new Float64Array(list.length);

  for (let index = 0; index < list.length; index += 1) {
    packed[index] = (Math.floor(hashInt(getKey(list[index]), seed) / rankScale) * indexScale) + index;
  }
  packed.sort();
  const shuffled = new Array<T>(list.length);

  for (let index = 0; index < packed.length; index += 1) {
    shuffled[index] = list[packed[index] % indexScale];
  }
  return shuffled;
}

export function sortByUint32Key<T>(list: readonly T[], getKey: (item: T) => number, { isAscending }: { isAscending: boolean }): T[] {
  let keys: Uint32Array = readOffsetKeys(list, getKey, { isAscending });
  let order: Uint32Array = new Uint32Array(list.length);
  let scratchKeys: Uint32Array = new Uint32Array(list.length);
  let scratchOrder: Uint32Array = new Uint32Array(list.length);
  const digitStarts = new Uint32Array(DIGIT_COUNT);
  let range = 0;

  for (let i = 0; i < keys.length; i += 1) {
    order[i] = i;
    range = Math.max(range, keys[i]);
  }

  for (let shift = 0; shift < KEY_BITS && (range >>> shift) !== 0; shift += DIGIT_BITS) {
    countDigitStarts(keys, shift, digitStarts);

    for (let i = 0; i < keys.length; i += 1) {
      const digit = (keys[i] >>> shift) & DIGIT_MASK;
      const destination = digitStarts[digit];

      digitStarts[digit] = destination + 1;
      scratchKeys[destination] = keys[i];
      scratchOrder[destination] = order[i];
    }
    [keys, scratchKeys] = [scratchKeys, keys];
    [order, scratchOrder] = [scratchOrder, order];
  }
  const sorted = new Array<T>(list.length);

  for (let i = 0; i < order.length; i += 1) {
    sorted[i] = list[order[i]];
  }
  return sorted;
}

export function intersectSortedNumbers(a: number[], b: number[]): number[] {
  const result: number[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push(a[i]);
      i += 1;
      j += 1;
    } else if (a[i] < b[j]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return result;
}

export function intersectSorted<T>(a: T[], b: T[], compare: (x: T, y: T) => number): T[] {
  const result: T[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    const order = compare(a[i], b[j]);

    if (order === 0) {
      result.push(a[i]);
      i += 1;
      j += 1;
    } else if (order < 0) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return result;
}

export function insertSorted(sorted: number[], value: number): void {
  sorted.splice(findFirstIndexWhere(sorted.length, index => sorted[index] >= value), 0, value);
}

export function removeValue(sorted: number[], value: number): void {
  const index = sorted.indexOf(value);

  if (index !== -1) {
    sorted.splice(index, 1);
  }
}

export function partition<V>(array: V[], matches: (value: V) => boolean): [V[], V[]] {
  const matching: V[] = [];
  const rest: V[] = [];

  for (const value of array) {
    (matches(value) ? matching : rest).push(value);
  }
  return [matching, rest];
}

export function chunk<V>(array: V[], chunkSize: number): V[][] {
  const result: V[][] = [];

  if (chunkSize <= 0) {
    return [array];
  }

  for (let i = 0; i < array.length; i += chunkSize) {
    result.push(array.slice(i, i + chunkSize));
  }
  return result;
}

export function grow<T extends Uint8Array | Uint16Array | Uint32Array | Float32Array | Float64Array>(array: T, capacity: number): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const next = new (array.constructor as any)(capacity) as T;

  next.set(array);
  return next;
}

function readOffsetKeys<T>(list: readonly T[], getKey: (item: T) => number, { isAscending }: { isAscending: boolean }): Uint32Array {
  const keys = new Uint32Array(list.length);
  let smallest = Number.POSITIVE_INFINITY;
  let largest = 0;

  for (let i = 0; i < list.length; i += 1) {
    const key = getKey(list[i]);

    if ((key >>> 0) !== key) {
      throw new RangeError(`sortByUint32Key key must be an integer in [0, 2^32): ${key}`);
    }
    keys[i] = key;
    smallest = Math.min(smallest, key);
    largest = Math.max(largest, key);
  }

  for (let i = 0; i < keys.length; i += 1) {
    keys[i] = isAscending ? keys[i] - smallest : largest - keys[i];
  }
  return keys;
}

function countDigitStarts(keys: Uint32Array, shift: number, digitStarts: Uint32Array): void {
  digitStarts.fill(0);

  for (const key of keys) {
    digitStarts[(key >>> shift) & DIGIT_MASK] += 1;
  }
  let start = 0;

  for (let digit = 0; digit < DIGIT_COUNT; digit += 1) {
    const count = digitStarts[digit];

    digitStarts[digit] = start;
    start += count;
  }
}
