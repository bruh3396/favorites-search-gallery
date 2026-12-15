import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { TagCategoryPartition } from "@/core/domain/tag/tag_category_partition";
import { TagCategoryPartitionView } from "@/core/ui/tag_category_partition_view/tag_category_partition_view";
import { h } from "@/core/ui/h/h";
import { partitionTagsByCategory } from "@/core/domain/tag/tag_category_partitioner";

interface ShownTags<T> {
  readonly favorite: T;
  readonly tagCategoryPartition: TagCategoryPartition;
}

export interface FavoriteLightboxTagsProps<T extends Pick<Favorite, "tags">> {
  favorite: Readable<T | undefined>;
  filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "getMany">;
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"];
  countMatchedFavorites: () => number;
  countFilteredFavorites: (exactSearchTerm: ExactSearchTerm) => number;
  isPlainSearch: FavoritesWorkspace["isPlainSearch"];
  addFilter: (exactSearchTerm: ExactSearchTerm, favorite: T) => void;
  search: (query: string, favorite: T) => void;
  searchInGrid: (query: string) => void;
  copyTag: (tag: string) => void;
  openSearchPage: (query: string) => void;
  openWikiPage: (tag: string) => void;
  searchPageShortcut?: string;
  renderTag: (tag: string, isSelected: Readable<boolean>, listMenuItems: () => readonly ContextMenuItem[]) => HTMLElement;
}

export function FavoriteLightboxTags<T extends Pick<Favorite, "tags">>({
  favorite, filters, tagCategoryLibrary, countFavoritesWithTag, countMatchedFavorites, countFilteredFavorites, isPlainSearch, addFilter, search, searchInGrid,
  copyTag, openSearchPage, openWikiPage, searchPageShortcut, renderTag
}: FavoriteLightboxTagsProps<T>): HTMLElement {
  const shownTags = new Signal<ShownTags<T> | null>(null);

  effect(() => {
    const currentFavorite = favorite.value;
    const showGroups = (categories: ReadonlyMap<string, TagCategory>): void => {
      if (favorite.peek() === currentFavorite && currentFavorite !== undefined) {
        shownTags.value = { favorite: currentFavorite, tagCategoryPartition: partitionFavoriteTags(currentFavorite.tags, categories, countFavoritesWithTag) };
      }
    };

    shownTags.value = null;

    if (currentFavorite !== undefined) {
      tagCategoryLibrary.getMany([...currentFavorite.tags]).then(showGroups, (error: unknown) => {
        console.error(error);
        showGroups(new Map());
      });
    }
  });
  const renderTags = (currentShownTags: ShownTags<T>): HTMLElement => h(TagCategoryPartitionView, {
    tagCategoryPartition: currentShownTags.tagCategoryPartition,
    renderTag: tag => renderTag(tag, computed(() => filters.value.has(tag)), (): readonly ContextMenuItem[] => {
        const favoriteCount = countFavoritesWithTag(tag);
        const appliedExactSearchTerm = filters.peek().get(tag);
        const matchedFavoriteCount = countMatchedFavorites();
        const createFilterItem = (label: string, icon: Icon, exactSearchTerm: ExactSearchTerm): ContextMenuItem => {
          const filteredFavoriteCount = countFilteredFavorites(exactSearchTerm);
          const isApplied = appliedExactSearchTerm?.isNegated === exactSearchTerm.isNegated;
          const isFlip = appliedExactSearchTerm !== undefined && !isApplied;
          return {
            label: isFlip ? `Flip to ${label}` : label,
            icon: isFlip ? "arrowDownUp" : icon,
            count: filteredFavoriteCount,
            status: isApplied ? "Applied" : undefined,
            disabled: isApplied || filteredFavoriteCount === matchedFavoriteCount || filteredFavoriteCount === 0,
            onChoose: () => addFilter(exactSearchTerm, currentShownTags.favorite)
          };
        };
        const isSearched = isPlainSearch(tag);
        return [
          {
            label: "Search", icon: "search", count: favoriteCount, status: isSearched ? "Current" : undefined, disabled: isSearched,
            onChoose: () => search(tag, currentShownTags.favorite)
          },
          createFilterItem("Include", "add", new ExactSearchTerm({ value: tag, isNegated: false })),
          createFilterItem("Exclude", "subtract", new ExactSearchTerm({ value: tag, isNegated: true })),
          { label: "Search in Grid", icon: "layoutGrid", count: favoriteCount, startsGroup: true, onChoose: () => searchInGrid(tag) },
          { label: "Copy", icon: "copy", onChoose: () => copyTag(tag) },
          { label: "Search Rule34", icon: "search", shortcut: searchPageShortcut, startsGroup: true, onChoose: () => openSearchPage(tag) },
          { label: "Rule34 Wiki", icon: "fileText", onChoose: () => openWikiPage(tag) }
        ];
    })
  });
  return <SwitchedView<ShownTags<T>> value={shownTags} render={renderTags} />;
}

function partitionFavoriteTags(
  tags: Iterable<string>,
  categories: ReadonlyMap<string, TagCategory>,
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"]
): TagCategoryPartition {
  const tagList = [...tags];
  const favoriteCountByTag = new Map(tagList.map(tag => [tag, countFavoritesWithTag(tag)]));
  return partitionTagsByCategory(tagList, tag => categories.get(tag), (a, b) => (
    favoriteCountByTag.get(a)! - favoriteCountByTag.get(b)! || a.localeCompare(b)
  ));
}
