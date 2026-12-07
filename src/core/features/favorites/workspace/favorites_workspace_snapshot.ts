import { Codec, createListCodec, createRecordCodec } from "@/core/utils/codec/codec";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { isBoolean, isRecord } from "@/core/utils/guard/unknown_utilities";
import { FAVORITES_SORT_KEYS } from "@/core/features/favorites/search/favorites_sort_key";
import { FieldGuards } from "@/core/utils/guard/field_guards";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSameKindGuard } from "@/core/utils/guard/same_kind_guard";
import { isPostStatusMask } from "@/core/domain/post/post_status_mask";
import { isRatingMask } from "@/core/domain/post/rating_mask";

interface TabGroup {
  readonly favoritesSearchOptions: readonly FavoritesSearchOptions[];
  readonly activeIndex: number;
}

interface SideTabSnapshot {
  readonly favoritesSearchOptions: FavoritesSearchOptions;
  readonly isOpen: boolean;
}

export interface FavoritesWorkspaceSnapshot {
  readonly tabGroups: readonly TabGroup[];
  readonly sideTabSnapshot: SideTabSnapshot;
}

const DEFAULT_SIDE_TAB_SNAPSHOT: SideTabSnapshot = { favoritesSearchOptions: DEFAULT_FAVORITES_SEARCH_OPTIONS, isOpen: false };

export const DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT: FavoritesWorkspaceSnapshot = {
  tabGroups: [{ favoritesSearchOptions: [DEFAULT_FAVORITES_SEARCH_OPTIONS], activeIndex: 0 }],
  sideTabSnapshot: DEFAULT_SIDE_TAB_SNAPSHOT
};
const FAVORITES_SEARCH_OPTIONS_GUARDS: FieldGuards<FavoritesSearchOptions> = {
  query: createSameKindGuard(""),
  isInverted: isBoolean,
  sortKey: createOneOfGuard(FAVORITES_SORT_KEYS),
  isSortAscending: isBoolean,
  allowedRatings: isRatingMask,
  allowedStatuses: isPostStatusMask,
  isBlacklistEnabled: isBoolean,
  isShuffled: isBoolean,
  shuffleSeed: isSeed
};
const FAVORITES_SEARCH_OPTIONS_CODEC = createRecordCodec(DEFAULT_FAVORITES_SEARCH_OPTIONS, FAVORITES_SEARCH_OPTIONS_GUARDS);
const TABS_CODEC = createListCodec(FAVORITES_SEARCH_OPTIONS_CODEC);
const SIDE_TAB_SNAPSHOT_CODEC: Codec<SideTabSnapshot> = {
  decode: (stored): SideTabSnapshot | undefined => (isRecord(stored) ? {
    favoritesSearchOptions: FAVORITES_SEARCH_OPTIONS_CODEC.decode(stored.favoritesSearchOptions) ?? DEFAULT_SIDE_TAB_SNAPSHOT.favoritesSearchOptions,
    isOpen: isBoolean(stored.isOpen) ? stored.isOpen : DEFAULT_SIDE_TAB_SNAPSHOT.isOpen
  } : undefined),
  encode: (sideTabSnapshot): unknown => ({
    favoritesSearchOptions: FAVORITES_SEARCH_OPTIONS_CODEC.encode(sideTabSnapshot.favoritesSearchOptions),
    isOpen: sideTabSnapshot.isOpen
  })
};
const TAB_GROUPS_CODEC = createListCodec<TabGroup>({
  decode: (stored): TabGroup | undefined => {
    if (!isRecord(stored)) {
      return undefined;
    }
    const favoritesSearchOptions = TABS_CODEC.decode(stored.favoritesSearchOptions);
    return favoritesSearchOptions !== undefined && favoritesSearchOptions.length > 0 ? {
      favoritesSearchOptions,
      activeIndex: decodeActiveIndex(stored.activeIndex, favoritesSearchOptions.length)
    } : undefined;
  },
  encode: (tabGroup): unknown => ({ favoritesSearchOptions: TABS_CODEC.encode(tabGroup.favoritesSearchOptions), activeIndex: tabGroup.activeIndex })
});

export const FAVORITES_WORKSPACE_SNAPSHOT_CODEC: Codec<FavoritesWorkspaceSnapshot> = {
  decode: (stored): FavoritesWorkspaceSnapshot | undefined => {
    if (!isRecord(stored)) {
      return undefined;
    }
    const tabGroups = TAB_GROUPS_CODEC.decode(stored.tabGroups);

    if (tabGroups === undefined || tabGroups.length === 0) {
      return undefined;
    }
    return { tabGroups, sideTabSnapshot: SIDE_TAB_SNAPSHOT_CODEC.decode(stored.sideTabSnapshot) ?? DEFAULT_SIDE_TAB_SNAPSHOT };
  },
  encode: (favoritesWorkspaceSnapshot): unknown => ({
    tabGroups: TAB_GROUPS_CODEC.encode(favoritesWorkspaceSnapshot.tabGroups),
    sideTabSnapshot: SIDE_TAB_SNAPSHOT_CODEC.encode(favoritesWorkspaceSnapshot.sideTabSnapshot)
  })
};

function isSeed(stored: unknown): stored is number {
  return Number.isInteger(stored) && (stored as number) >= 0;
}

function decodeActiveIndex(stored: unknown, tabCount: number): number {
  return typeof stored === "number" && Number.isInteger(stored) && stored >= 0 && stored < tabCount ? stored : 0;
}
