import { DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, FavoriteAspectRatioRecorder } from "@/core/app/favorites/search_panel/favorite_aspect_ratio_recorder";
import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { APP_STORAGE_SCHEMA } from "@/core/app/shared/storage/app_storage_schema";
import AUTOCOMPLETE_CSS from "@/core/features/autocomplete/styles.css?inline";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesResultCount } from "@/core/app/mobile_favorites/search_results/favorites_result_count";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { FloatingPillButton } from "@/core/ui/components/mobile/floating_pill_button/floating_pill_button";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { History } from "@/core/boundary/ports/history/history";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import MOBILE_CSS from "@/core/ui/components/mobile/styles.css?inline";
import MOBILE_FAVORITES_CSS from "@/core/app/mobile_favorites/styles.css?inline";
import { MobileFavoritesApp } from "@/core/app/mobile_favorites/mobile_favorites_app";
import { MobileFavoritesHelp } from "@/core/app/mobile_favorites/help/mobile_favorites_help";
import { MobileFavoritesScreen } from "@/core/app/mobile_favorites/mobile_favorites_screen";
import { MobileProgressLine } from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line";
import { MobileToast } from "@/core/ui/components/mobile/mobile_toast/mobile_toast";
import { MountableApp } from "@/core/app/shared/mountable_app";
import { Page } from "@/core/ui/components/mobile/page/page";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { PushDrawer } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { SearchSyntaxGuide } from "@/core/app/mobile_favorites/help/search_syntax_guide";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StatusPill } from "@/core/ui/components/mobile/status_pill/status_pill";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TabPanel } from "@/core/ui/components/shared/tabs/tab_panel";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindKeyboardInsets } from "@/core/app/mobile_favorites/keyboard_insets_binder";
import { bindMobileAppearance } from "@/core/app/mobile_favorites/mobile_appearance_binder";
import { bindTouchPanGuard } from "@/core/ui/gestures/touch_pan_guard_binder";
import { composeMobileFavoritesDrawer } from "@/core/app/mobile_favorites/drawer/mobile_favorites_drawer_composer";
import { composeMobileFavoritesSearchBar } from "@/core/app/mobile_favorites/search_editor/mobile_favorites_search_bar_composer";
import { composeMobileFavoritesSearchOptions } from "@/core/app/mobile_favorites/search_options/mobile_favorites_search_options_composer";
import { composeMobileFavoritesSearchResults } from "@/core/app/mobile_favorites/search_results/mobile_favorites_search_results_composer";
import { composeMobileFavoritesSettings } from "@/core/app/mobile_favorites/settings/mobile_favorites_settings_composer";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { measureFavoritesLoadProgress } from "@/core/app/favorites/favorites_load_progress_measurer";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

const TOAST_SHOWN_DURATION = 3_000;

export interface MobileFavoritesAppConfiguration extends FavoritesServiceConfiguration {
  readonly favoritesOwnerId: string;
  readonly colorScheme: ColorScheme;
  readonly scriptVersion: string;
}

export interface MobileFavoritesAppDependencies extends Omit<
  FavoritesServiceDependencies, "postLibrary" | "remotePages" | "tagCategoryLookup" | "tagCategoriesLoaded" | "tagCategoriesSaved" | "newFavoritePostIds"
> {
  localPosts: LocalPosts;
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remotePosts: RemotePosts;
  remoteMedia: RemoteMedia;
  remotePages: Pick<RemotePages, "postExists" | "postUrl" | "accountUrl" | "postsUrl" | "poolsUrl" | "forumUrl">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "lockZoom" | "pinDocument" | "observeKeyboard" | "readDevicePixelRatio">;
  storedValueStorage: StoredValueStorage;
  hostPage: HostPage;
  history: History;
}

export function composeMobileFavoritesApp(configuration: MobileFavoritesAppConfiguration, dependencies: MobileFavoritesAppDependencies): MountableApp {
  const { favoritesOwnerId, colorScheme } = configuration;
  const { localFavorites, localPosts, localTagCategories, storedValueStorage } = dependencies;
  const { remoteFavorites, remotePosts, remoteMedia, remotePages, remoteTagDictionary } = dependencies;
  const { scheduler, randomSource, hostPage, sizeObserver, viewport, visibilityObserver, history } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, colorScheme, hostPage);
  const { mobileFavorites: mobileFavoritesPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["mobileFavorites"]);
  const appState = createStoredTree(APP_STORAGE_SCHEMA.state, appStorage.state, ["favorites", "favoritesSearchHistory"]);
  const { favorites: favoritesState, favoritesSearchHistory } = appState;
  const ownerState = favoritesState.get(favoritesOwnerId);
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: favoritesSearchHistory });
  const tagCategoryLibrary = new TagCategoryLibrary({ localTagCategories, remoteTagDictionary });
  const backStack = new BackStack({ history });
  const postLibrary = new PostLibrary({
    localPosts, remotePosts, remoteMedia, tagCategoryLookup: tagCategoryLibrary.get, scheduler,
    saveTagCategories: (tagCategories): Promise<void> => tagCategoryLibrary.save(tagCategories)
  });
  const favoritesService = createFavoritesService({
    userOwnsFavorites: configuration.userOwnsFavorites, userLoggedIn: configuration.userLoggedIn, blacklistedTags: configuration.blacklistedTags
  }, {
    localFavorites, remoteFavorites, remotePages, scheduler, postLibrary, randomSource,
    tagCategoryLookup: tagCategoryLibrary.get, tagCategoriesLoaded: tagCategoryLibrary.loaded, tagCategoriesSaved: tagCategoryLibrary.saved,
    newFavoritePostIds: ownerState.newFavoritePostIds
  });
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: ownerState.workspace, randomSource,
    createTab: (favoritesSearchOptions, favoritesTabView): FavoritesTab => createFavoritesTab(
      { pageSize: remoteFavorites.pageSize },
      favoritesService.createSearch({ options: favoritesSearchOptions }),
      favoritesTabView
    )
  });
  const favoriteAspectRatioRecorder = new FavoriteAspectRatioRecorder(DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, {
    aspectRatios: ownerState.aspectRatios, scheduler,
    results: favoritesWorkspace.matchedFavorites
  });
  const paused = new Signal(false);
  const drawerOpen = new Signal(false);
  const searchOptionsOpen = new Signal(false);
  const helpOpen = new Signal(false);
  const settingsOpen = new Signal(false);
  const searchSyntaxOpen = new Signal(false);
  const openSearchSyntax = (): void => backStack.openLayer(searchSyntaxOpen);
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const announce = (message: string): void => {
    toastNotice.value = { message };
  };
  const newSearchRequests = new Emitter<void>();
  const thumbnailLoader = new ThumbnailLoader(DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, MOBILE_CSS, AUTOCOMPLETE_CSS, MOBILE_FAVORITES_CSS]
      }, container.ownerDocument);

      viewport.lockZoom();
      viewport.pinDocument();
      hostPage.setHeaderVisible(false);
      appRoot.mount(container);
      const openDrawer = (): void => backStack.openLayer(drawerOpen);

      appRoot.element.append(render(container.ownerDocument, () => {
        const mobileFavoritesScreen = h(MobileFavoritesScreen, {
          searchPanels: h(TabPanel<FavoritesTab>, {
            tabManager: favoritesWorkspace.tabManager,
            renderPanel: ({ value: favoritesTab }) => composeMobileFavoritesSearchResults(favoritesTab, {
              favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused,
              remoteMedia, remotePages
            })
          }),
          progressChild: h(MobileProgressLine, {
            label: "Loading Favorites", progress: computed(() => measureFavoritesLoadProgress(favoritesService.loadState.value))
          }),
          topEndChild: h(FloatingPill, {}, [
            h(FloatingPillButton, {
              icon: "listFilter",
              label: "Search Options",
              highlighted: computed(() => favoritesWorkspace.activeFavoritesSearch.value.changedSearchOptionCount.value > 0),
              onClick: () => backStack.openLayer(searchOptionsOpen)
            }),
            h(FavoritesResultCount, { resultCount: computed(() => favoritesWorkspace.matchedFavorites.value.length) })
          ]),
          statusChild: h(StatusPill, { text: favoritesService.loadStatus }),
          bottomChild: composeMobileFavoritesSearchBar({
            favoritesWorkspace, favoritesService, tagCategoryLibrary, searchHistory, backStack, sizeObserver, newSearchRequests, searchSyntaxOpen,
            openSearchSyntax
          }),
          openDrawer
        });
        const searchOptionsSheet = h(BottomSheet, {
          label: "Search Options", material: "glass", open: searchOptionsOpen, close: () => backStack.back(), scheduler
        }, h(SwitchedView<FavoritesSearch>, {
          value: favoritesWorkspace.activeFavoritesSearch,
          render: favoritesSearch => composeMobileFavoritesSearchOptions({ userOwnsFavorites: configuration.userOwnsFavorites }, { favoritesSearch })
        }));
        return h(MobileFavoritesApp, {}, [
          h(PushDrawer, {
            label: "Menu",
            open: drawerOpen,
            drawer: composeMobileFavoritesDrawer({ scriptVersion: configuration.scriptVersion }, {
              open: drawerOpen, favoritesWorkspace, searchHistory, remotePages, backStack, scheduler, announce,
              close: () => backStack.back(),
              typeNewSearch: () => newSearchRequests.emit(),
              openHelp: () => backStack.openLayer(helpOpen),
              openSettings: () => backStack.openLayer(settingsOpen)
            }),
            canSwipeOpen: () => backStack.layerCount === 0,
            onOpenChange: isOpen => (isOpen ? openDrawer() : backStack.back()),
            scheduler
          }, mobileFavoritesScreen),
          searchOptionsSheet,
          h(Page, { title: "Help", open: helpOpen, close: () => backStack.back() }, h(MobileFavoritesHelp, { openSearchSyntax })),
          composeMobileFavoritesSettings({ sharedPreferences, mobileFavoritesPreferences, open: settingsOpen, backStack, scheduler }),
          h(Page, { title: HELP_LINKS.searchSyntax.label, open: searchSyntaxOpen, close: () => backStack.back() }, h(SearchSyntaxGuide, {
            getTextSpans: scanSearchBoxTextSpans
          })),
          h(MobileToast, { toastNotice, scheduler, shownDuration: TOAST_SHOWN_DURATION })
        ]);
      }).result);
      bindMobileAppearance(appRoot.element, { sharedPreferences, hostPage });
      bindKeyboardInsets(appRoot.element, { viewport });
      bindTouchPanGuard(appRoot.element);
      backStack.load();
      tagCategoryLibrary.fetchRemote().catch(console.error);
      favoritesService.restored.wait().then(() => tagCategoryLibrary.loadStored().catch(console.error), console.error);
      favoritesService.load().catch(console.error);
    }
  };
}
