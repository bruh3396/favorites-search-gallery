import { Occurrence } from "@/core/utils/reactive/occurrence";

export function mergeOccurrences<V>(...occurrences: readonly Occurrence<V>[]): Occurrence<V> {
  const on = (listener: (value: V) => void): (() => void) => {
    const offs = occurrences.map(occurrence => occurrence.on(listener));
    return () => offs.forEach(off => off());
  };
  return {
    on,
    once: (listener: (value: V) => void): (() => void) => {
      const off = on(value => {
        off();
        listener(value);
      });
      return off;
    }
  };
}
