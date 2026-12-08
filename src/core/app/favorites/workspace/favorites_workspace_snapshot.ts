import { Codec, createListCodec, createRecordCodec } from "@/core/utils/codec/codec";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { isBoolean, isRecord } from "@/core/utils/guard/unknown_utilities";
import { FAVORITES_SORT_KEYS } from "@/core/features/favorites/search/favorites_sort_key";
import { FieldGuards } from "@/core/utils/guard/field_guards";
import { GROUPABLE_TAG_CATEGORIES } from "@/core/app/favorites/workspace/groupable_tag_categories";
import { TERM_GROUP_SORT_KEYS } from "@/core/app/favorites/workspace/term_group_sort_key";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSameKindGuard } from "@/core/utils/guard/same_kind_guard";
import { isPostStatusMask } from "@/core/domain/post/post_status_mask";
import { isRatingMask } from "@/core/domain/post/rating_mask";

interface TabSnapshot {
  readonly favoritesSearchOptions: FavoritesSearchOptions;
  readonly favoritesTabView: FavoritesTabView;
}

interface TabGroupSnapshot {
  readonly snapshots: readonly TabSnapshot[];
  readonly activeIndex: number;
}

interface SplitViewTabSnapshot extends TabSnapshot {
  readonly isOpen: boolean;
}

export interface FavoritesWorkspaceSnapshot {
  readonly tabGroupSnapshots: readonly TabGroupSnapshot[];
  readonly splitViewTabSnapshot: SplitViewTabSnapshot;
}

const DEFAULT_TAB_SNAPSHOT: TabSnapshot = { favoritesSearchOptions: DEFAULT_FAVORITES_SEARCH_OPTIONS, favoritesTabView: DEFAULT_FAVORITES_TAB_VIEW };
const DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT: SplitViewTabSnapshot = { ...DEFAULT_TAB_SNAPSHOT, isOpen: false };

export const DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT: FavoritesWorkspaceSnapshot = {
  tabGroupSnapshots: [{ snapshots: [DEFAULT_TAB_SNAPSHOT], activeIndex: 0 }],
  splitViewTabSnapshot: DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT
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
const FAVORITES_TAB_VIEW_GUARDS: FieldGuards<FavoritesTabView> = {
  groupedTagCategory: createOneOfGuard([undefined, ...GROUPABLE_TAG_CATEGORIES]),
  groupSortKey: createOneOfGuard(TERM_GROUP_SORT_KEYS),
  isGroupSortAscending: isBoolean
};
const FAVORITES_SEARCH_OPTIONS_CODEC = createRecordCodec(DEFAULT_FAVORITES_SEARCH_OPTIONS, FAVORITES_SEARCH_OPTIONS_GUARDS);
const FAVORITES_TAB_VIEW_CODEC = createRecordCodec(DEFAULT_FAVORITES_TAB_VIEW, FAVORITES_TAB_VIEW_GUARDS);
const TAB_SNAPSHOT_CODEC: Codec<TabSnapshot> = {
  decode: (stored): TabSnapshot | undefined => {
    if (!isRecord(stored)) {
      return undefined;
    }
    const favoritesSearchOptions = FAVORITES_SEARCH_OPTIONS_CODEC.decode(stored.favoritesSearchOptions);
    return favoritesSearchOptions === undefined ? undefined : {
      favoritesSearchOptions,
      favoritesTabView: FAVORITES_TAB_VIEW_CODEC.decode(stored.favoritesTabView) ?? DEFAULT_FAVORITES_TAB_VIEW
    };
  },
  encode: (tabSnapshot): unknown => ({
    favoritesSearchOptions: FAVORITES_SEARCH_OPTIONS_CODEC.encode(tabSnapshot.favoritesSearchOptions),
    favoritesTabView: FAVORITES_TAB_VIEW_CODEC.encode(tabSnapshot.favoritesTabView)
  })
};
const TAB_SNAPSHOTS_CODEC = createListCodec(TAB_SNAPSHOT_CODEC);
const SPLIT_VIEW_TAB_SNAPSHOT_CODEC: Codec<SplitViewTabSnapshot> = {
  decode: (stored): SplitViewTabSnapshot | undefined => (isRecord(stored) ? {
    favoritesSearchOptions: FAVORITES_SEARCH_OPTIONS_CODEC.decode(stored.favoritesSearchOptions) ?? DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT.favoritesSearchOptions,
    favoritesTabView: FAVORITES_TAB_VIEW_CODEC.decode(stored.favoritesTabView) ?? DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT.favoritesTabView,
    isOpen: isBoolean(stored.isOpen) ? stored.isOpen : DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT.isOpen
  } : undefined),
  encode: (splitViewTabSnapshot): unknown => ({
    ...TAB_SNAPSHOT_CODEC.encode(splitViewTabSnapshot) as object,
    isOpen: splitViewTabSnapshot.isOpen
  })
};
const TAB_GROUP_SNAPSHOTS_CODEC = createListCodec<TabGroupSnapshot>({
  decode: (stored): TabGroupSnapshot | undefined => {
    if (!isRecord(stored)) {
      return undefined;
    }
    const tabSnapshots = TAB_SNAPSHOTS_CODEC.decode(stored.snapshots);
    return tabSnapshots !== undefined && tabSnapshots.length > 0 ? {
      snapshots: tabSnapshots,
      activeIndex: decodeActiveIndex(stored.activeIndex, tabSnapshots.length)
    } : undefined;
  },
  encode: (tabGroupSnapshot): unknown => ({
    snapshots: TAB_SNAPSHOTS_CODEC.encode(tabGroupSnapshot.snapshots),
    activeIndex: tabGroupSnapshot.activeIndex
  })
});

export const FAVORITES_WORKSPACE_SNAPSHOT_CODEC: Codec<FavoritesWorkspaceSnapshot> = {
  decode: (stored): FavoritesWorkspaceSnapshot | undefined => {
    if (!isRecord(stored)) {
      return undefined;
    }
    const tabGroupSnapshots = TAB_GROUP_SNAPSHOTS_CODEC.decode(stored.tabGroupSnapshots);

    if (tabGroupSnapshots === undefined || tabGroupSnapshots.length === 0) {
      return undefined;
    }
    return { tabGroupSnapshots, splitViewTabSnapshot: SPLIT_VIEW_TAB_SNAPSHOT_CODEC.decode(stored.splitViewTabSnapshot) ?? DEFAULT_SPLIT_VIEW_TAB_SNAPSHOT };
  },
  encode: (favoritesWorkspaceSnapshot): unknown => ({
    tabGroupSnapshots: TAB_GROUP_SNAPSHOTS_CODEC.encode(favoritesWorkspaceSnapshot.tabGroupSnapshots),
    splitViewTabSnapshot: SPLIT_VIEW_TAB_SNAPSHOT_CODEC.encode(favoritesWorkspaceSnapshot.splitViewTabSnapshot)
  })
};

function isSeed(stored: unknown): stored is number {
  return Number.isInteger(stored) && (stored as number) >= 0;
}

function decodeActiveIndex(stored: unknown, tabCount: number): number {
  return typeof stored === "number" && Number.isInteger(stored) && stored >= 0 && stored < tabCount ? stored : 0;
}
