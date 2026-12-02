import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { ContextMenu } from "@/core/ui/components/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { Icon } from "@/core/ui/components/icon/icon";
import { TagCategory } from "@/core/domain/tag_category/tag_category";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxTagsClass = {
  root: "fsg-FavoriteLightboxTags",
  group: "fsg-FavoriteLightboxTags-group",
  tag: "fsg-FavoriteLightboxTags-tag"
} as const;

const GROUP_ORDER = ["artist", "character", "copyright", "metadata", "general"] as const;

type TagGroupCategory = typeof GROUP_ORDER[number];

interface TagGroup {
  readonly category: TagGroupCategory;
  readonly tags: readonly string[];
}

interface ShownTags<T> {
  readonly favorite: T;
  readonly tagGroups: readonly TagGroup[];
}

export interface FavoriteLightboxTagsProps<T extends Pick<Favorite, "tags">> {
  favorite: Readable<T | undefined>;
  filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  tagCategoryResolver: Pick<TagCategoryResolver, "resolve">;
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
}

export function FavoriteLightboxTags<T extends Pick<Favorite, "tags">>({
  favorite, filters, tagCategoryResolver, countFavoritesWithTag, countMatchedFavorites, countFilteredFavorites, isPlainSearch, addFilter, search, searchInGrid,
  copyTag, openSearchPage, openWikiPage
}: FavoriteLightboxTagsProps<T>): HTMLElement {
  const shownTags = new Signal<ShownTags<T> | undefined>(undefined);
  const root = <div className={FavoriteLightboxTagsClass.root} /> as HTMLElement;
  const createGroupsScope = captureScope();
  let shown: Scoped<HTMLElement[]> | undefined;

  effect(() => {
    const currentFavorite = favorite.value;
    const showGroups = (categories: ReadonlyMap<string, TagCategory>): void => {
      if (favorite.peek() === currentFavorite && currentFavorite !== undefined) {
        shownTags.value = { favorite: currentFavorite, tagGroups: groupTagsByCategory(currentFavorite.tags, categories, countFavoritesWithTag) };
      }
    };

    shownTags.value = undefined;

    if (currentFavorite !== undefined) {
      tagCategoryResolver.resolve([...currentFavorite.tags]).then(showGroups, (error: unknown) => {
        console.error(error);
        showGroups(new Map());
      });
    }
  });
  effect(() => {
    const currentShownTags = shownTags.value;

    shown?.dispose();
    shown = createGroupsScope(() => (currentShownTags === undefined ? [] : currentShownTags.tagGroups.map(tagGroup => (
      <ul className={FavoriteLightboxTagsClass.group} data-category={tagGroup.category}>
        {tagGroup.tags.map(tag => (
          <li>
            {h(ContextMenu, {
              target: (
                <button type="button" className={FavoriteLightboxTagsClass.tag} dataset={{ filtered: computed(() => String(filters.value.has(tag))) }}>
                  {tag}
                </button>
              ) as HTMLElement,
              opensOn: "clickOrContextmenu",
              listItems: (): readonly ContextMenuItem[] => {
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
                  { label: "Search Rule34", icon: "search", startsGroup: true, onChoose: () => openSearchPage(tag) },
                  { label: "Rule34 Wiki", icon: "fileText", onChoose: () => openWikiPage(tag) }
                ];
              }
            })}
          </li>
        ))}
      </ul>
    ) as HTMLElement)));
    root.replaceChildren(...shown.result);
  });
  onCleanup(() => shown?.dispose());
  return root;
}

function groupTagsByCategory(
  tags: Iterable<string>,
  categories: ReadonlyMap<string, TagCategory>,
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"]
): TagGroup[] {
  const tagList = [...tags];
  const favoriteCountByTag = new Map(tagList.map(tag => [tag, countFavoritesWithTag(tag)]));
  const byRarity = (tag: string, otherTag: string): number => (
    favoriteCountByTag.get(tag)! - favoriteCountByTag.get(otherTag)! || tag.localeCompare(otherTag)
  );
  return GROUP_ORDER
    .map(category => ({ category, tags: tagList.filter(tag => toGroupCategory(categories.get(tag)) === category).sort(byRarity) }))
    .filter(group => group.tags.length > 0);
}

function toGroupCategory(category: TagCategory | undefined): TagGroupCategory {
  return category === undefined || category === "unknown" ? "general" : category;
}
