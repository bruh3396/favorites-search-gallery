import { MediaItem } from "@/core/domain/media/media_item";

export function listPinnedItems<T extends MediaItem>(
  retainedItems: readonly T[],
  prefetchedItems: readonly T[],
  { shown }: { shown: boolean }
): readonly T[] {
  if (!shown) {
    return prefetchedItems;
  }
  const retainedItemIds = new Set(retainedItems.map(item => item.id));
  return [...retainedItems, ...prefetchedItems.filter(item => !retainedItemIds.has(item.id))];
}
