import { TAG_CATEGORY_DEFINITIONS, TagCategory } from "@/core/domain/tag/tag_category";
import { TERM_GROUP_SORT_KEYS, TERM_GROUP_SORT_KEY_DEFINITIONS, TermGroupSortKey } from "@/core/app/favorites/workspace/term_group_sort_key";
import { Chip } from "@/core/ui/components/desktop/chip/chip";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchOptionsRow } from "@/core/app/favorites/desktop/search_panel/search_options/favorites_search_options_row";
import { FavoritesSortChip } from "@/core/app/favorites/desktop/search_panel/search_options/favorites_sort_chip";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { GROUPABLE_TAG_CATEGORIES } from "@/core/app/favorites/workspace/groupable_tag_categories";
import { MaskChip } from "@/core/ui/components/desktop/mask_chip/mask_chip";
import { POST_STATUS_FILTER_CHOICES } from "@/core/app/favorites/desktop/search_panel/search_options/post_status_filter_choices";
import { RATING_FILTER_CHOICES } from "@/core/app/favorites/desktop/search_panel/search_options/rating_filter_choices";
import { SelectChip } from "@/core/app/favorites/desktop/search_panel/search_options/select_chip";
import { SortChip } from "@/core/ui/components/desktop/sort_chip/sort_chip";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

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

const TERM_GROUP_SORT_CHOICES: readonly ControlChoice<TermGroupSortKey>[] = TERM_GROUP_SORT_KEYS
  .map(termGroupSortKey => ({ value: termGroupSortKey, label: TERM_GROUP_SORT_KEY_DEFINITIONS[termGroupSortKey].label }));

const VIEW_CHOICES: readonly ControlChoice<TagCategory | undefined>[] = [
  { value: undefined, label: "Posts" },
  ...GROUPABLE_TAG_CATEGORIES.map(tagCategory => ({ value: tagCategory, label: TAG_CATEGORY_DEFINITIONS[tagCategory].pluralLabel }))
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
      h(ToggledView, {
        when: computed(() => !favoritesTab.isGrouped.value),
        render: () => h(Chip, { label: "Shuffle", highlighted: isShuffled, onClick: () => favoritesSearch.shuffle() })
      }),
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
        controlChoices: POST_STATUS_FILTER_CHOICES,
        value: computed(() => favoritesSearchOptions.value.allowedStatuses),
        onValueChange: allowedStatuses => favoritesSearch.updateOptions({ allowedStatuses })
      }),
      h(MaskChip, {
        label: "Rating",
        controlChoices: RATING_FILTER_CHOICES,
        value: computed(() => favoritesSearchOptions.value.allowedRatings),
        onValueChange: allowedRatings => favoritesSearch.updateOptions({ allowedRatings })
      })
    ]
  });
}
