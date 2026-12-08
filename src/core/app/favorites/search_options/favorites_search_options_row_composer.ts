import { Chip } from "@/core/ui/components/chip/chip";
import { ControlChoice } from "@/core/ui/components/control/control_choice";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchOptionsRow } from "@/core/app/favorites/search_options/favorites_search_options_row";
import { FavoritesSortChip } from "@/core/app/favorites/search_options/favorites_sort_chip";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { GROUPABLE_TAG_CATEGORIES } from "@/core/features/favorites/workspace/groupable_tag_categories";
import { MaskChip } from "@/core/ui/components/mask_chip/mask_chip";
import { SelectChip } from "@/core/app/favorites/search_options/select_chip";
import { SortChip } from "@/core/ui/components/sort_chip/sort_chip";
import { SwitchedView } from "@/core/ui/components/switched_view/switched_view";
import { TAG_CATEGORY_LABELS } from "@/core/app/favorites/tag_category_labels";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TermGroupSortKey } from "@/core/features/favorites/workspace/term_group_sort_key";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { toPostStatusMask } from "@/core/domain/post/post_status_mask";
import { toRatingMask } from "@/core/domain/post/rating_mask";

export interface FavoritesSearchOptionsRowConfiguration {
  readonly userOwnsFavorites: boolean;
}

export interface FavoritesSearchOptionsRowDependencies {
  favoritesSearch: Pick<
    FavoritesSearch,
    "options" | "changedSearchOptionCount" | "shuffle" | "invert" | "toggleBlacklist" | "updateOptions" | "resetOptions"
  >;
  favoritesTab: Pick<FavoritesTab, "groupedTagCategory" | "isGrouped" | "groupSortKey" | "isGroupSortAscending" | "isGroupReordered">;
}

const TERM_GROUP_SORT_CHOICES: readonly ControlChoice<TermGroupSortKey>[] = [
  { value: "count", label: "Count" },
  { value: "name", label: "Name" }
];

const VIEW_CHOICES: readonly ControlChoice<TagCategory | undefined>[] = [
  { value: undefined, label: "Posts" },
  ...GROUPABLE_TAG_CATEGORIES.map(tagCategory => ({ value: tagCategory, label: TAG_CATEGORY_LABELS[tagCategory] }))
];

export function composeFavoritesSearchOptionsRow(
  configuration: FavoritesSearchOptionsRowConfiguration,
  dependencies: FavoritesSearchOptionsRowDependencies
): HTMLElement {
  const { favoritesSearch, favoritesTab } = dependencies;
  const { groupedTagCategory, groupSortKey, isGroupSortAscending } = favoritesTab;
  const { options: favoritesSearchOptions } = favoritesSearch;
  const isShuffled = computed(() => favoritesSearchOptions.value.isShuffled);
  const isInverted = computed(() => favoritesSearchOptions.value.isInverted);
  const isBlacklistEnabled = computed(() => favoritesSearchOptions.value.isBlacklistEnabled);
  return h(FavoritesSearchOptionsRow, {
    changedSearchOptionCount: favoritesSearch.changedSearchOptionCount,
    resetSearchOptions: () => favoritesSearch.resetOptions(),
    viewChild: h(SelectChip<TagCategory | undefined>, {
      label: "View",
      controlChoices: VIEW_CHOICES,
      value: groupedTagCategory,
      highlighted: favoritesTab.isGrouped,
      onValueChange: tagCategory => {
        groupedTagCategory.value = tagCategory;
      }
    }),
    orderChild: [
      h(SwitchedView<boolean>, {
        value: favoritesTab.isGrouped,
        render: isGrouped => (isGrouped ? h(SortChip<TermGroupSortKey>, {
          controlChoices: TERM_GROUP_SORT_CHOICES,
          sortKey: groupSortKey,
          isSortAscending: isGroupSortAscending,
          highlighted: favoritesTab.isGroupReordered,
          onSortKeyChange: termGroupSortKey => {
            groupSortKey.value = termGroupSortKey;
          },
          onSortAscendingChange: isSortAscending => {
            isGroupSortAscending.value = isSortAscending;
          }
        }) : h(FavoritesSortChip, {
          favoritesSearchOptions,
          onSortKeyChange: sortKey => favoritesSearch.updateOptions({ sortKey }),
          onSortAscendingChange: isSortAscending => favoritesSearch.updateOptions({ isSortAscending })
        }))
      }),
      h(Chip, { label: "Shuffle", highlighted: isShuffled, onClick: () => favoritesSearch.shuffle() }),
      h(Chip, { label: "Invert", highlighted: isInverted, pressed: isInverted, onClick: () => favoritesSearch.invert() }),
      configuration.userOwnsFavorites && h(Chip, {
        label: "Blacklist",
        highlighted: isBlacklistEnabled,
        pressed: isBlacklistEnabled,
        onClick: () => favoritesSearch.toggleBlacklist()
      })
    ],
    filterChild: [
      h(MaskChip, {
        label: "Status",
        controlChoices: [
          { value: toPostStatusMask("active") | toPostStatusMask("deleted"), label: "Available" },
          { value: toPostStatusMask("purged"), label: "Removed" }
        ],
        value: computed(() => favoritesSearchOptions.value.allowedStatuses),
        onValueChange: allowedStatuses => favoritesSearch.updateOptions({ allowedStatuses })
      }),
      h(MaskChip, {
        label: "Rating",
        controlChoices: [
          { value: toRatingMask("explicit"), label: "Explicit" },
          { value: toRatingMask("questionable"), label: "Questionable" },
          { value: toRatingMask("safe"), label: "Safe" }
        ],
        value: computed(() => favoritesSearchOptions.value.allowedRatings),
        onValueChange: allowedRatings => favoritesSearch.updateOptions({ allowedRatings })
      })
    ]
  });
}
