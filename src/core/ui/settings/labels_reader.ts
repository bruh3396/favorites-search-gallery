export function readLabels<M extends string>(definitions: Readonly<Record<M, { readonly label: string }>>): Readonly<Record<M, string>> {
  return Object.fromEntries(Object.entries<{ readonly label: string }>(definitions).map(([member, { label }]) => [member, label])) as Record<M, string>;
}
