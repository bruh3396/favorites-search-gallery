import { describe, expect, test } from "vitest";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { measureFavoritesLoadProgress } from "@/core/features/favorites/load/favorites_load_progress_measurer";

describe("measureFavoritesLoadProgress", () => {
  test.each([
    { favoritesLoadState: { phase: "fetching", loadedCount: 150, expectedCount: 600 }, share: 0.25 },
    { favoritesLoadState: { phase: "restoring", loadedCount: 300, expectedCount: 600 }, share: 0.5 }
  ] satisfies { favoritesLoadState: FavoritesLoadState; share: number }[])(
    "gives the share loaded so far while $favoritesLoadState.phase",
    ({ favoritesLoadState, share }) => {
      expect(measureFavoritesLoadProgress(favoritesLoadState)).toBe(share);
    }
  );

  test.each([
    { phase: "fetching", loadedCount: 150, expectedCount: null },
    { phase: "restoring", loadedCount: 0, expectedCount: 0 },
    ...(["starting", "preparing", "saving", "pulling", "indexing", "checkingMissing"] as const).map(phase => ({ phase }))
  ] satisfies FavoritesLoadState[])("measures indeterminate progress while $phase without a share", favoritesLoadState => {
    expect(measureFavoritesLoadProgress(favoritesLoadState)).toBe("indeterminate");
  });

  test.each([
    { phase: "loaded", newCount: 0, unfavoritedCount: 0 },
    { phase: "interrupted" }
  ] satisfies FavoritesLoadState[])("measures idle progress once $phase", favoritesLoadState => {
    expect(measureFavoritesLoadProgress(favoritesLoadState)).toBe("idle");
  });
});
