import { Readable, Signal, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { ContextMenu } from "@/core/ui/components/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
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

export interface FavoriteLightboxTagsProps {
  favorite: Readable<Pick<Favorite, "tags"> | undefined>;
  tagCategoryResolver: Pick<TagCategoryResolver, "resolve">;
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"];
  countMatchedFavoritesWithTag: FavoritesSession["countMatchedFavoritesWithTag"];
  searchInNewTab: (query: string) => void;
  openSearchPage: (query: string) => void;
}

export function FavoriteLightboxTags({
  favorite, tagCategoryResolver, countFavoritesWithTag, countMatchedFavoritesWithTag, searchInNewTab, openSearchPage
}: FavoriteLightboxTagsProps): HTMLElement {
  const groups = new Signal<readonly TagGroup[]>([]);
  const root = <div className={FavoriteLightboxTagsClass.root} /> as HTMLElement;
  const createGroupsScope = captureScope();
  let shown: Scoped<HTMLElement[]> | undefined;

  effect(() => {
    const currentFavorite = favorite.value;
    const showGroups = (categories: ReadonlyMap<string, TagCategory>): void => {
      if (favorite.peek() === currentFavorite && currentFavorite !== undefined) {
        groups.value = groupTagsByCategory(currentFavorite.tags, categories, countFavoritesWithTag);
      }
    };

    groups.value = [];

    if (currentFavorite !== undefined) {
      tagCategoryResolver.resolve([...currentFavorite.tags]).then(showGroups, (error: unknown) => {
        console.error(error);
        showGroups(new Map());
      });
    }
  });
  effect(() => {
    const currentGroups = groups.value;

    shown?.dispose();
    shown = createGroupsScope(() => currentGroups.map(tagGroup => (
      <ul className={FavoriteLightboxTagsClass.group} data-category={tagGroup.category}>
        {tagGroup.tags.map(tag => (
          <li>
            {h(ContextMenu, {
              target: <button type="button" className={FavoriteLightboxTagsClass.tag}>{tag}</button> as HTMLElement,
              opensOn: "click",
              readHeading: () => `${countFavoritesWithTag(tag)} Favorites · ${countMatchedFavoritesWithTag(tag)} Here`,
              listItems: (): readonly ContextMenuItem[] => [
                { label: "Search", icon: "search", onChoose: () => searchInNewTab(tag) },
                { label: "Search Rule34", icon: "search", startsGroup: true, onChoose: () => openSearchPage(tag) }
              ]
            })}
          </li>
        ))}
      </ul>
    ) as HTMLElement));
    root.replaceChildren(...shown.result);
  });
  onCleanup(() => shown?.dispose());
  return root;
}

function groupTagsByCategory(
  tags: Iterable<string>,
  categories: ReadonlyMap<string, TagCategory>,
  countFavoritesWithTag: FavoriteLightboxTagsProps["countFavoritesWithTag"]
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
