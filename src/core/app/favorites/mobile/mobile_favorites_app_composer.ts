import { DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, FavoriteAspectRatioRecorder } from "@/core/features/favorites/favorite_aspect_ratio_recorder";
import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { h, render } from "@/core/ui/h/h";
import AUTOCOMPLETE_CSS from "@/core/features/autocomplete/styles.css?inline";
import { AppRoot } from "@/core/ui/app_root/app_root";
import BULK_DOWNLOAD_CSS from "@/core/features/bulk_download/styles.css?inline";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FAVORITES_STORAGE_SCHEMA } from "@/core/app/favorites/favorites_storage_schema";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { History } from "@/core/boundary/ports/history/history";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import MOBILE_CSS from "@/core/ui/components/mobile/styles.css?inline";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import MOBILE_FAVORITES_CSS from "@/core/app/favorites/mobile/styles.css?inline";
import MOBILE_LIGHTBOX_CSS from "@/core/features/lightbox/mobile/styles.css?inline";
import { MOBILE_THUMBNAIL_LOADER_CONFIGURATION } from "@/core/features/thumbnails/mobile_thumbnail_loader_configuration";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MobileFavoritesApp } from "@/core/app/favorites/mobile/mobile_favorites_app";
import { MobileFavoritesHelp } from "@/core/app/favorites/mobile/help/mobile_favorites_help";
import { MobileToast } from "@/core/ui/components/mobile/mobile_toast/mobile_toast";
import { MountableApp } from "@/core/app/shared/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Page } from "@/core/ui/components/mobile/page/page";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { PushDrawer } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { SearchSyntaxGuide } from "@/core/app/favorites/mobile/help/search_syntax_guide";
import { Signal } from "@/core/utils/reactive/signal";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindKeyboardInsets } from "@/core/app/shared/keyboard_insets_binder";
import { bindMobileAppearance } from "@/core/app/shared/mobile_appearance_binder";
import { bindTouchPanGuard } from "@/core/ui/gestures/touch_pan_guard_binder";
import { composeMobileFavoritesBulkDownload } from "@/core/app/favorites/mobile/bulk_download/mobile_favorites_bulk_download_composer";
import { composeMobileFavoritesDrawer } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer_composer";
import { composeMobileFavoritesLightbox } from "@/core/app/favorites/mobile/lightbox/mobile_favorites_lightbox_composer";
import { composeMobileFavoritesScreen } from "@/core/app/favorites/mobile/screen/mobile_favorites_screen_composer";
import { composeMobileFavoritesSearchOptions } from "@/core/app/favorites/mobile/search_options/mobile_favorites_search_options_composer";
import { composeMobileFavoritesSettings } from "@/core/app/favorites/mobile/settings/mobile_favorites_settings_composer";
import { composeMobileFavoritesWelcome } from "@/core/app/favorites/mobile/welcome/mobile_favorites_welcome_composer";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createBulkDownloadService } from "@/core/features/bulk_download/bulk_download_service";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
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
  remotePages: Pick<RemotePages, "postExists" | "postUrl" | "accountUrl" | "postsUrl" | "poolsUrl" | "forumUrl" | "searchUrl" | "wikiUrl">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "lockZoom" | "pinDocument" | "observeKeyboard" | "readDevicePixelRatio" | "readSize">;
  storedValueStorage: StoredValueStorage;
  hostPage: HostPage;
  history: History;
  navigator: Navigator;
  fileSaver: FileSaver;
  clipboard: Clipboard;
}

export function composeMobileFavoritesApp(configuration: MobileFavoritesAppConfiguration, dependencies: MobileFavoritesAppDependencies): MountableApp {
  const { favoritesOwnerId, colorScheme } = configuration;
  const { localFavorites, localPosts, localTagCategories, storedValueStorage } = dependencies;
  const { remoteFavorites, remotePosts, remoteMedia, remotePages, remoteTagDictionary } = dependencies;
  const { scheduler, randomSource, hostPage, sizeObserver, viewport, visibilityObserver, history, navigator, fileSaver, clipboard } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, colorScheme, hostPage);
  const { mobileFavorites: mobileFavoritesPreferences } = createStoredTree(
    MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
    appStorage.preferences,
    ["mobileFavorites"]
  );
  const { favorites: favoritesState, favoritesSearchHistory } = createStoredTree(
    FAVORITES_STORAGE_SCHEMA.state,
    appStorage.state,
    ["favorites", "favoritesSearchHistory"]
  );
  const { newFavorites } = createStoredTree(SHARED_STORAGE_SCHEMA.state, appStorage.state, ["newFavorites"]);
  const { mobileFavoritesWelcomeSeen } = createStoredTree(MOBILE_FAVORITES_APP_STORAGE_SCHEMA.state, appStorage.state, ["mobileFavoritesWelcomeSeen"]);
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
    newFavoritePostIds: newFavorites.get(favoritesOwnerId).postIds
  });
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: ownerState.workspace, randomSource,
    createTab: (favoritesSearchOptions, favoritesTabView): FavoritesTab => createFavoritesTab(
      { pageSize: remoteFavorites.pageSize },
      favoritesService.createSearch({ options: favoritesSearchOptions }),
      favoritesTabView
    )
  });
  const bulkDownloadPreferences = mobileFavoritesPreferences.bulkDownload;
  const bulkDownloadService = createBulkDownloadService({
    remoteMedia, scheduler, randomSource, fileSaver, tagCategoryLookup: tagCategoryLibrary.get,
    zipCapacityFiles: bulkDownloadPreferences.zipCapacityFiles, bulkDownloadFilenameCategories: bulkDownloadPreferences.filenameCategories
  });
  const bulkDownloader = new BulkDownloader({ createBulkDownload: bulkDownloadService.createBulkDownload });
  const favoriteAspectRatioRecorder = new FavoriteAspectRatioRecorder(DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, {
    aspectRatios: ownerState.aspectRatios, scheduler,
    results: favoritesWorkspace.matchedFavorites
  });
  const drawerOpen = new Signal(false);
  const searchOptionsOpen = new Signal(false);
  const bulkDownloadOpen = new Signal(false);
  const helpOpen = new Signal(false);
  const settingsOpen = new Signal(false);
  const searchSyntaxOpen = new Signal(false);
  const welcomeOpen = new Signal(false);
  const openSearchSyntax = (): void => backStack.openLayer(searchSyntaxOpen);
  const openSettings = (): void => backStack.openLayer(settingsOpen);
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const announce = (message: string): void => {
    toastNotice.value = { message };
  };
  const newSearchRequests = new Emitter<void>();
  const mobileFavoritesLightbox = composeMobileFavoritesLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, mobileFavoritesPreferences, favoritesWorkspace, favoritesService, backStack, announce,
    tagCategoryLibrary, navigator, remotePages,
    copyText: (text, message): void => {
      clipboard.write(text).then(() => announce(message), console.error);
    },
    mediaResolver: new MediaResolver(media => remoteMedia.resolveMedia(media)),
    lightboxActions: new PostActions({ remoteMedia, remotePages, navigator, fileSaver, clipboard, announce })
  });
  const paused = mobileFavoritesLightbox.lightbox.isPresent;
  const thumbnailLoader = new ThumbnailLoader(MOBILE_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, MOBILE_CSS, AUTOCOMPLETE_CSS, BULK_DOWNLOAD_CSS, MOBILE_LIGHTBOX_CSS, MOBILE_FAVORITES_CSS]
      }, container.ownerDocument);

      viewport.lockZoom();
      viewport.pinDocument();
      hostPage.setHeaderVisible(false);
      appRoot.mount(container);
      const openDrawer = (): void => backStack.openLayer(drawerOpen);

      appRoot.element.append(render(container.ownerDocument, () => {
        const mobileFavoritesScreen = composeMobileFavoritesScreen({
          favoritesWorkspace, favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler,
          thumbnailLoader, paused, remoteMedia, remotePages, tagCategoryLibrary, searchHistory, backStack, newSearchRequests, searchSyntaxOpen,
          openSearchSyntax,
          openSettings,
          openSearchOptions: () => backStack.openLayer(searchOptionsOpen),
          openDrawer,
          openLightbox: (favoritesSearch, favorite) => mobileFavoritesLightbox.open(favoritesSearch, favorite)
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
              openBulkDownload: () => backStack.openLayer(bulkDownloadOpen),
              openHelp: () => backStack.openLayer(helpOpen),
              openSettings
            }),
            canSwipeOpen: () => backStack.layerCount === 0,
            onOpenChange: isOpen => (isOpen ? openDrawer() : backStack.back()),
            scheduler
          }, mobileFavoritesScreen),
          mobileFavoritesLightbox.createView(),
          searchOptionsSheet,
          composeMobileFavoritesBulkDownload({
            bulkDownloader, scheduler, viewport, favoritesLoaded: favoritesService.loaded, favoritesWorkspace, bulkDownloadPreferences,
            tagCategoryLookup: tagCategoryLibrary.get, open: bulkDownloadOpen, backStack
          }),
          h(Page, { title: "Help", open: helpOpen, close: () => backStack.back() }, h(MobileFavoritesHelp, {
            openWelcome: () => backStack.openLayer(welcomeOpen),
            openSearchSyntax
          })),
          composeMobileFavoritesSettings({ sharedPreferences, mobileFavoritesPreferences, open: settingsOpen, backStack, scheduler }),
          h(Page, { title: HELP_LINKS.searchSyntax.label, open: searchSyntaxOpen, close: () => backStack.back() }, h(SearchSyntaxGuide, {
            getTextSpans: scanSearchBoxTextSpans
          })),
          composeMobileFavoritesWelcome({ welcomeOpen, welcomeSeen: mobileFavoritesWelcomeSeen, backStack, navigator, scheduler }),
          h(MobileToast, { toastNotice, scheduler, shownDuration: TOAST_SHOWN_DURATION })
        ]);
      }).result);
      bindMobileAppearance(appRoot.element, { sharedPreferences, hostPage });
      bindKeyboardInsets(appRoot.element, { viewport });
      bindTouchPanGuard(appRoot.element);
      backStack.load();
      tagCategoryLibrary.fetchRemote().catch(console.error);
      favoritesService.restored.wait().then(() => tagCategoryLibrary.loadStored().catch(console.error), console.error);
      favoritesService.loaded.wait().then(() => {
        if (!mobileFavoritesWelcomeSeen.value && backStack.layerCount === 0) {
          backStack.openLayer(welcomeOpen);
        }
      }, console.error);
      favoritesService.load().catch(console.error);
    }
  };
}
