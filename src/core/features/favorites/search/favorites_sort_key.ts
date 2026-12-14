import { METRICS } from "@/core/domain/search/metric";

export const FAVORITES_SORT_KEYS = ["favorited", ...METRICS, "random"] as const;

export type FavoritesSortKey = (typeof FAVORITES_SORT_KEYS)[number];

export const FAVORITES_SORT_KEY_DEFINITIONS: Readonly<Record<FavoritesSortKey, { readonly label: string }>> = {
  favorited: { label: "Favorited" },
  id: { label: "Uploaded" },
  score: { label: "Score" },
  width: { label: "Width" },
  height: { label: "Height" },
  duration: { label: "Duration" },
  changedAt: { label: "Changed" },
  random: { label: "Random" }
};
