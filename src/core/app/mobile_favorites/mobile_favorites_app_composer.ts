import { DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, FavoriteAspectRatioRecorder } from "@/core/app/favorites/search_panel/favorite_aspect_ratio_recorder";
import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { Emitter } from "@/core/utils/reactive/emitter";
import FAVORITES_RESULT_COUNT_CSS from "@/core/app/mobile_favorites/favorites_result_count.css?inline";
import { FavoritesResultCount } from "@/core/app/mobile_favorites/favorites_result_count";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { History } from "@/core/boundary/ports/history/history";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import MOBILE_FAVORITES_APP_CSS from "@/core/app/mobile_favorites/mobile_favorites_app.css?inline";
import MOBILE_FAVORITES_MENU_CSS from "@/core/app/mobile_favorites/mobile_favorites_menu.css?inline";
import MOBILE_FAVORITES_SCREEN_CSS from "@/core/app/mobile_favorites/mobile_favorites_screen.css?inline";
import MOBILE_FAVORITES_SEARCH_BAR_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_bar.css?inline";
import MOBILE_FAVORITES_SEARCH_INPUT_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_input.css?inline";
import MOBILE_FAVORITES_SEARCH_PAGE_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_page.css?inline";
import MOBILE_FAVORITES_SEARCH_PANEL_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_panel.css?inline";
import { MobileFavoritesApp } from "@/core/app/mobile_favorites/mobile_favorites_app";
import { MobileFavoritesScreen } from "@/core/app/mobile_favorites/mobile_favorites_screen";
import { MountableApp } from "@/core/app/mountable_app";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { ProgressLine } from "@/core/ui/components/progress_line/progress_line";
import { PushDrawer } from "@/core/ui/components/push_drawer/push_drawer";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import SEARCH_SYNTAX_KEYS_CSS from "@/core/app/mobile_favorites/search_syntax_keys.css?inline";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StatusText } from "@/core/ui/components/status_text/status_text";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import TAG_SUGGESTER_CSS from "@/core/features/autocomplete/tag_suggester.css?inline";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TabPanel } from "@/core/ui/components/tabs/tab_panel";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindKeyboardInsets } from "@/core/app/mobile_favorites/keyboard_insets_binder";
import { bindMobileAppearance } from "@/core/app/mobile_favorites/mobile_appearance_binder";
import { bindTouchPanGuard } from "@/core/ui/gestures/touch_pan_guard_binder";
import { composeMobileFavoritesMenu } from "@/core/app/mobile_favorites/mobile_favorites_menu_composer";
import { composeMobileFavoritesSearchBar } from "@/core/app/mobile_favorites/mobile_favorites_search_bar_composer";
import { composeMobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel_composer";
import { createAppStorage } from "@/core/app/storage/app_storage";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { measureFavoritesLoadProgress } from "@/core/app/favorites/favorites_load_progress_measurer";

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
  const menuOpen = new Signal(false);
  const newSearchRequests = new Emitter<void>();
  const thumbnailLoader = new ThumbnailLoader(DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [
          UI_CSS, MOBILE_FAVORITES_APP_CSS, MOBILE_FAVORITES_SCREEN_CSS, MOBILE_FAVORITES_MENU_CSS, MOBILE_FAVORITES_SEARCH_PANEL_CSS,
          FAVORITES_RESULT_COUNT_CSS, MOBILE_FAVORITES_SEARCH_BAR_CSS, MOBILE_FAVORITES_SEARCH_INPUT_CSS, SEARCH_SYNTAX_KEYS_CSS,
          MOBILE_FAVORITES_SEARCH_PAGE_CSS, TAG_SUGGESTER_CSS
        ]
      }, container.ownerDocument);

      viewport.lockZoom();
      viewport.pinDocument();
      hostPage.setHeaderVisible(false);
      appRoot.mount(container);
      const openMenu = (): void => {
        menuOpen.value = true;
        backStack.push(() => {
          menuOpen.value = false;
        });
      };

      appRoot.element.append(render(container.ownerDocument, () => h(MobileFavoritesApp, {}, h(PushDrawer, {
        label: "Menu",
        open: menuOpen,
        drawer: composeMobileFavoritesMenu({ scriptVersion: configuration.scriptVersion }, {
          open: menuOpen, favoritesWorkspace, searchHistory, remotePages,
          close: () => backStack.back(),
          typeNewSearch: () => newSearchRequests.emit()
        }),
        canSwipeOpen: () => backStack.layerCount === 0,
        onOpenChange: isOpen => (isOpen ? openMenu() : backStack.back()),
        scheduler
      }, h(MobileFavoritesScreen, {
        searchPanels: h(TabPanel<FavoritesTab>, {
          tabManager: favoritesWorkspace.tabManager,
          renderPanel: ({ value: favoritesTab }) => composeMobileFavoritesSearchPanel(favoritesTab, {
            favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused,
            remoteMedia, remotePages
          })
        }),
        progressChild: h(ProgressLine, {
          label: "Loading Favorites", progress: computed(() => measureFavoritesLoadProgress(favoritesService.loadState.value))
        }),
        topEndChild: h(FloatingPill, {}, h(FavoritesResultCount, { resultCount: computed(() => favoritesWorkspace.matchedFavorites.value.length) })),
        statusChild: h("div", { hidden: computed(() => favoritesService.loadStatus.value === "") }, h(FloatingPill, {}, h(StatusText, {
          text: favoritesService.loadStatus
        }))),
        bottomChild: composeMobileFavoritesSearchBar({
          favoritesWorkspace, favoritesService, tagCategoryLibrary, searchHistory, backStack, sizeObserver, newSearchRequests
        }),
        openMenu
      })))).result);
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
