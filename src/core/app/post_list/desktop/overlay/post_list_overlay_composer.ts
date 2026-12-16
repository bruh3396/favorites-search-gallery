import { Child, h } from "@/core/ui/h/h";
import { FAVORITE_INDICATORS, FAVORITE_INDICATOR_DEFINITIONS, FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { GRID_LAYOUT_KINDS, GRID_LAYOUT_KIND_DEFINITIONS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LIGHTBOX_MODES, LIGHTBOX_MODE_DEFINITIONS, LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { NATIVE_HEADER_MODES, NATIVE_HEADER_MODE_DEFINITIONS, NativeHeaderMode } from "@/core/app/post_list/desktop/overlay/native_header_mode";
import { PostListAutocompleteDependencies, createPostListAutocomplete } from "@/core/app/post_list/autocomplete/post_list_autocomplete";
import { ScrollHeading, ScrollHeadingConfiguration, updateScrollHeading } from "@/core/app/post_list/desktop/overlay/scroll_heading";
import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TILE_HEART_VISIBILITY_DEFINITIONS, TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { CycleTile } from "@/core/ui/components/desktop/cycle_tile/cycle_tile";
import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { POST_LIST_SETTING_RANGES } from "@/core/app/post_list/desktop/post_list_setting_ranges";
import { PageStrip } from "@/core/ui/components/desktop/page_strip/page_strip";
import { PostListApiTile } from "@/core/app/post_list/desktop/overlay/dock/post_list_api_tile";
import { PostListApiView } from "@/core/app/post_list/desktop/overlay/dock/post_list_api_view";
import { PostListDock } from "@/core/app/post_list/desktop/overlay/dock/post_list_dock";
import { PostListOverlay } from "@/core/app/post_list/desktop/overlay/post_list_overlay";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { PostListPagerBar } from "@/core/app/post_list/desktop/overlay/post_list_pager_bar";
import { PostListPreferences } from "@/core/app/post_list/desktop/post_list_preferences";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { PostListWaitStatus } from "@/core/app/post_list/desktop/overlay/post_list_wait_status";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

export interface PostListOverlayConfiguration {
  readonly scriptVersion: string;
}

export interface PostListOverlayDependencies {
  postListPager: Pick<
    PostListPager,
    "shownIndex" | "awaitedIndex" | "canGoToNext" | "canGoToPrevious" | "nextPending" | "previousPending" | "goTo" | "goToNext" | "goToPrevious"
  >;
  postListService: Pick<PostListService, "pages" | "lastIndex">;
  hostPostList: Pick<HostPostList, "searchQuery" | "pageUrl">;
  remotePages: Pick<RemotePages, "searchUrl" | "accountOptionsUrl">;
  apiConnection: Pick<ApiConnection, "status" | "connect" | "connectAutomatically" | "disconnect">;
  apiViewOpen: Signal<boolean>;
  createApiPrompt: () => Child;
  navigator: Pick<Navigator, "navigate">;
  postListPreferences: Pick<PostListPreferences, "grid" | "lightbox" | "infiniteScrollEnabled" | "nativeSidebarVisible" | "nativeHeaderMode">;
  postListDockCollapsed: StoredValue<boolean>;
  postListPageStripVisible: StoredValue<boolean>;
  virtualGridHandle: Pick<VirtualGridHandle, "viewportTop" | "isScrolledToEnd" | "scrollToFraction">;
  remoteTagSuggestions: PostListAutocompleteDependencies["remoteTagSuggestions"];
  snippetLibrary: PostListAutocompleteDependencies["snippetLibrary"];
  scheduler: PostListAutocompleteDependencies["scheduler"];
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
}

const INFINITE_SCROLL_CHOICES: readonly ControlChoice<boolean>[] = [{ value: false, label: "Off" }, { value: true, label: "On" }];
const NATIVE_SIDEBAR_VISIBLE_CHOICES: readonly ControlChoice<boolean>[] = [{ value: true, label: "Shown" }, { value: false, label: "Hidden" }];
const SCROLL_HEADING_CONFIGURATION: ScrollHeadingConfiguration = { turnDistance: 24 };

export function composePostListOverlay(configuration: PostListOverlayConfiguration, dependencies: PostListOverlayDependencies): HTMLElement {
  const {
    postListPager, postListService, hostPostList, remotePages, apiConnection, apiViewOpen, createApiPrompt, navigator, postListPreferences,
    postListDockCollapsed, postListPageStripVisible, virtualGridHandle, remoteTagSuggestions, snippetLibrary, scheduler, searchHistory
  } = dependencies;
  const { viewportTop, isScrolledToEnd } = virtualGridHandle;
  const scrollHeading = new Signal<ScrollHeading>({ isScrollingDown: false, turnPosition: 0 });
  const dockFocused = new Signal(false);
  const collapsed = computed(() => postListDockCollapsed.value ||
    (scrollHeading.value.isScrollingDown && viewportTop.value > 0 && !isScrolledToEnd.value && !dockFocused.value));

  const openApiView = (): void => {
    apiViewOpen.value = true;
  };
  const closeApiView = (): void => {
    apiViewOpen.value = false;
  };
  const expand = (): void => {
    postListDockCollapsed.set(false);
    scrollHeading.value = { isScrollingDown: false, turnPosition: viewportTop.peek() };
  };

  effect(() => {
    scrollHeading.value = updateScrollHeading(scrollHeading.peek(), viewportTop.value, SCROLL_HEADING_CONFIGURATION);
  });
  effect(() => {
    if (apiViewOpen.value) {
      expand();
    }
  });
  const { textAssist, activeDescendantElement, popupChild } = createPostListAutocomplete({ remoteTagSuggestions, snippetLibrary, scheduler });
  const { grid } = postListPreferences;
  const { awaitedIndex, shownIndex } = postListPager;
  const shownOrAwaitedIndex = computed(() => awaitedIndex.value ?? shownIndex.value);
  const setColumnCount = (columnCount: number): void => {
    const { min, max } = POST_LIST_SETTING_RANGES.columnCount;

    grid.columnCount.set(Math.min(Math.max(columnCount, min), max));
  };
  return h(PostListOverlay, {
    statusChild: h(PostListWaitStatus, {
      status: computed(() => {
        const awaitedPageIndex = awaitedIndex.value;
        const status = awaitedPageIndex === null ? undefined : postListService.pages.value.get(awaitedPageIndex)?.status;
        return status === "loading" || status === "retrying" ? status : null;
      }),
      pageNumber: computed(() => shownOrAwaitedIndex.value + 1),
      pageUrl: computed(() => hostPostList.pageUrl(shownOrAwaitedIndex.value)),
      promptChild: createApiPrompt()
    }),
    dockChild: h(PostListDock, {
      scriptVersion: configuration.scriptVersion,
      query: new Signal(hostPostList.searchQuery),
      submittedQueries: searchHistory.submittedQueries,
      collapsed,
      fieldPopupChild: popupChild,
      textAssist,
      activeDescendantElement,
      settingsChild: [
        h(CycleTile<LightboxMode>, {
          icon: "image", label: "Gallery",
          controlChoices: LIGHTBOX_MODES.map(value => ({ value, label: LIGHTBOX_MODE_DEFINITIONS[value].label })), offValue: "off",
          value: postListPreferences.lightbox.mode, onValueChange: value => postListPreferences.lightbox.mode.set(value)
        }),
        h(CycleTile<NativeHeaderMode>, {
          icon: "panelTop", label: "Header",
          controlChoices: NATIVE_HEADER_MODES.map(value => ({ value, label: NATIVE_HEADER_MODE_DEFINITIONS[value].label })), offValue: "hidden",
          value: postListPreferences.nativeHeaderMode, onValueChange: value => postListPreferences.nativeHeaderMode.set(value)
        }),
        h(CycleTile<boolean>, {
          icon: "panelLeft", label: "Sidebar", controlChoices: NATIVE_SIDEBAR_VISIBLE_CHOICES, offValue: false,
          value: postListPreferences.nativeSidebarVisible, onValueChange: value => postListPreferences.nativeSidebarVisible.set(value)
        }),
        h(CycleTile<FavoriteIndicator>, {
          icon: "heartFilled", label: "Favorites",
          controlChoices: FAVORITE_INDICATORS.map(value => ({ value, label: FAVORITE_INDICATOR_DEFINITIONS[value].label })), offValue: "off",
          value: grid.favoriteIndicator, onValueChange: value => grid.favoriteIndicator.set(value)
        }),
        h(CycleTile<TileHeartVisibility>, {
          icon: "heartPlus", label: "Heart",
          controlChoices: TILE_HEART_VISIBILITIES.map(value => ({ value, label: TILE_HEART_VISIBILITY_DEFINITIONS[value].label })), offValue: "off",
          value: grid.tileHeartVisibility, onValueChange: value => grid.tileHeartVisibility.set(value)
        }),
        h(CycleTile<ThumbnailQuality>, {
          icon: "signalHigh", label: "Quality",
          controlChoices: THUMBNAIL_QUALITIES.map(value => ({
            value, label: THUMBNAIL_QUALITY_DEFINITIONS[value].label, icon: THUMBNAIL_QUALITY_DEFINITIONS[value].icon
          })),
          value: grid.thumbnailQuality, onValueChange: value => grid.thumbnailQuality.set(value)
        }),
        h(CycleTile<GridLayoutKind>, {
          icon: "layoutColumn", label: "Layout",
          controlChoices: GRID_LAYOUT_KINDS.map(value => ({
            value, label: GRID_LAYOUT_KIND_DEFINITIONS[value].label, icon: GRID_LAYOUT_KIND_DEFINITIONS[value].icon
          })),
          value: grid.layout, onValueChange: value => grid.layout.set(value)
        }),
        h(CycleTile<boolean>, {
          icon: "infinite", label: "Infinite", controlChoices: INFINITE_SCROLL_CHOICES, offValue: false,
          value: postListPreferences.infiniteScrollEnabled, onValueChange: value => postListPreferences.infiniteScrollEnabled.set(value)
        }),
        h(PostListApiTile, { status: apiConnection.status, openApiView })
      ],
      settingsViewChild: h(PostListApiView, {
        status: apiConnection.status,
        accountOptionsUrl: remotePages.accountOptionsUrl(),
        connect: pastedText => {
          apiConnection.connect(pastedText).catch(console.error);
        },
        connectAutomatically: () => {
          apiConnection.connectAutomatically().catch(console.error);
        },
        disconnect: () => apiConnection.disconnect(),
        close: closeApiView
      }),
      settingsViewOpen: apiViewOpen,
      closeSettingsView: closeApiView,
      getTextSpans: scanSearchBoxTextSpans,
      search: query => {
        searchHistory.record(query);
        navigator.navigate(remotePages.searchUrl(query));
      },
      collapse: () => postListDockCollapsed.set(true),
      expand,
      addColumn: () => setColumnCount(grid.columnCount.peek() + 1),
      removeColumn: () => setColumnCount(grid.columnCount.peek() - 1),
      onFocusedChange: focused => {
        dockFocused.value = focused;
      }
    }),
    pagerBarChild: h("div", { hidden: collapsed }, h(PostListPagerBar, {
      shownIndex,
      infiniteScrollEnabled: postListPreferences.infiniteScrollEnabled,
      folded: computed(() => !postListPageStripVisible.value),
      onFoldedChange: folded => postListPageStripVisible.set(!folded),
      stripChild: h(PageStrip, {
        pages: postListService.pages,
        shownIndex,
        lastIndex: postListService.lastIndex,
        goTo: index => {
          postListPager.goTo(index).catch(console.error);
        }
      }),
      canGoToNext: postListPager.canGoToNext,
      canGoToPrevious: postListPager.canGoToPrevious,
      nextPending: postListPager.nextPending,
      previousPending: postListPager.previousPending,
      goToNext: () => {
        postListPager.goToNext().catch(console.error);
      },
      goToPrevious: () => {
        postListPager.goToPrevious().catch(console.error);
      },
      scrollToTop: () => virtualGridHandle.scrollToFraction(0)
    }))
  });
}
