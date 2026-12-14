export function pluck<K extends string, T, F extends keyof T>(record: Readonly<Record<K, T>>, field: F): Readonly<Record<K, T[F]>> {
  return Object.fromEntries(Object.entries<T>(record).map(([key, value]) => [key, value[field]])) as Record<K, T[F]>;
}
