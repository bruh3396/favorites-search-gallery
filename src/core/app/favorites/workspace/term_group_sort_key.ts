export const TERM_GROUP_SORT_KEYS = ["count", "name"] as const;

export type TermGroupSortKey = (typeof TERM_GROUP_SORT_KEYS)[number];
