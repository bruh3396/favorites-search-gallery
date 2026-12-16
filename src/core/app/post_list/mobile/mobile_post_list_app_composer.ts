import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import AUTOCOMPLETE_CSS from "@/core/features/autocomplete/styles.css?inline";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { History } from "@/core/boundary/ports/history/history";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import { LocalFavorites } from "@/core/boundary/ports/local_favorites/local_favorites";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import MOBILE_CSS from "@/core/ui/components/mobile/styles.css?inline";
import MOBILE_LIGHTBOX_CSS from "@/core/features/lightbox/mobile/styles.css?inline";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import MOBILE_POST_LIST_CSS from "@/core/app/post_list/mobile/styles.css?inline";
import { MOBILE_THUMBNAIL_LOADER_CONFIGURATION } from "@/core/features/thumbnails/mobile_thumbnail_loader_configuration";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MobilePostListApp } from "@/core/app/post_list/mobile/mobile_post_list_app";
import { MobilePostListDrawer } from "@/core/app/post_list/mobile/drawer/mobile_post_list_drawer";
import { MobilePostListHelp } from "@/core/app/post_list/mobile/help/mobile_post_list_help";
import { MobileToast } from "@/core/ui/components/mobile/mobile_toast/mobile_toast";
import { MountableApp } from "@/core/app/shared/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { Page } from "@/core/ui/components/mobile/page/page";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostListFeed } from "@/core/app/post_list/feed/post_list_feed";
import { PostListFeedSequence } from "@/core/app/post_list/feed/post_list_feed_sequence";
import { PushDrawer } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { RemoteApiAccess } from "@/core/boundary/ports/remote_api_access/remote_api_access";
import { RemoteFavorites } from "@/core/boundary/ports/remote_favorites/remote_favorites";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindKeyboardInsets } from "@/core/app/shared/keyboard_insets_binder";
import { bindMobileAppearance } from "@/core/app/shared/mobile_appearance_binder";
import { bindTouchPanGuard } from "@/core/ui/gestures/touch_pan_guard_binder";
import { composeMobilePostListLightbox } from "@/core/app/post_list/mobile/lightbox/mobile_post_list_lightbox_composer";
import { composeMobilePostListScreen } from "@/core/app/post_list/mobile/screen/mobile_post_list_screen_composer";
import { composeMobilePostListSettings } from "@/core/app/post_list/mobile/settings/mobile_post_list_settings_composer";
import { createApiConnection } from "@/core/features/api_connection/api_connection";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const EXTEND_DISTANCE = 1.5;
const TOAST_SHOWN_DURATION = 3_000;

export interface MobilePostListAppConfiguration {
  readonly colorScheme: ColorScheme;
  readonly userLoggedIn: boolean;
  readonly favoritesOwnerId: string;
  readonly scriptVersion: string;
}

export interface MobilePostListAppDependencies {
  remoteFavorites: Pick<RemoteFavorites, "add" | "remove">;
  localFavorites: Pick<LocalFavorites, "getAll" | "remove">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Viewport;
  scheduler: Scheduler;
  remoteMedia: RemoteMedia;
  remotePages: RemotePages;
  remotePostList: RemotePostList;
  remoteApiAccess: RemoteApiAccess;
  remoteTagSuggestions: RemoteTagSuggestions;
  apiCredentials: StoredValue<string>;
  hostPostList: HostPostList;
  hostPage: HostPage;
  storedValueStorage: StoredValueStorage;
  history: History;
  navigator: Navigator;
  fileSaver: FileSaver;
  clipboard: Clipboard;
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remoteTagCategories: RemoteTagCategories;
}

export function composeMobilePostListApp(configuration: MobilePostListAppConfiguration, dependencies: MobilePostListAppDependencies): MountableApp {
  const { colorScheme, favoritesOwnerId, scriptVersion } = configuration;
  const { remoteFavorites, localFavorites, remoteMedia, remotePages, remotePostList, remoteApiAccess, remoteTagSuggestions, apiCredentials } = dependencies;
  const { visibilityObserver, sizeObserver, viewport, scheduler, hostPostList, hostPage, storedValueStorage, history } = dependencies;
  const { navigator, fileSaver, clipboard } = dependencies;
  const { localTagCategories, remoteTagDictionary, remoteTagCategories } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, colorScheme, hostPage);
  const { mobilePostList: mobilePostListPreferences } = createStoredTree(
    MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences,
    appStorage.preferences,
    ["mobilePostList"]
  );
  const { postListSearchHistory } = createStoredTree(POST_LIST_STORAGE_SCHEMA.state, appStorage.state, ["postListSearchHistory"]);
  const { newFavorites } = createStoredTree(SHARED_STORAGE_SCHEMA.state, appStorage.state, ["newFavorites"]);
  const { postIds: newFavoritePostIds } = newFavorites.get(favoritesOwnerId);
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: postListSearchHistory });
  const { pageSize, searchQuery, initialPageIndex } = hostPostList;
  const apiConnection = createApiConnection({ apiCredentials, remoteApiAccess, remotePages });
  const postListService = createPostListService({
    initialPageIndex, initialPostListPage: hostPostList.readInitialPage(), searchQuery
  }, { remotePostList, remoteMedia });
  const virtualGridHandle = new VirtualGridHandle();
  const postListFeed = new PostListFeed({ initialPageIndex, extendDistance: EXTEND_DISTANCE }, { postListService, virtualGridHandle, scheduler });
  const backStack = new BackStack({ history });
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const announce = (message: string): void => {
    toastNotice.value = { message };
  };
  const mediaResolver = new MediaResolver(media => remoteMedia.resolveMedia(media));
  const favoritesActions = new FavoritesActions({ favoritedByDefault: false, userLoggedIn: configuration.userLoggedIn }, {
    remoteFavorites, localFavorites,
    acceptsChanges: (): boolean => true
  });
  const tagCategoryLibrary = new TagCategoryLibrary({ localTagCategories, remoteTagDictionary, remoteTagCategories });
  const copyText = (text: string, message: string): void => {
    clipboard.write(text).then(() => announce(message), console.error);
  };
  const mobilePostListLightbox = composeMobilePostListLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, mobilePostListPreferences, favoritesActions, backStack, announce,
    lightboxActions: new PostActions({ remoteMedia, remotePages, navigator, fileSaver, clipboard, announce }),
    locateItem: post => virtualGridHandle.locate(post.id),
    mediaSequence: new PostListFeedSequence({ pageSize }, { postListFeed }),
    tagCategoryLibrary, navigator, remotePages, copyText
  });
  const { lightbox } = mobilePostListLightbox;
  const paused = lightbox.isPresent;
  const thumbnailLoader = new ThumbnailLoader(MOBILE_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  const pinnedPostIds = computed((): ReadonlySet<string> => {
    const currentPost = lightbox.currentItem.value;
    return new Set(currentPost === undefined ? [] : [currentPost.id]);
  });
  const drawerOpen = new Signal(false);
  const settingsOpen = new Signal(false);
  const helpOpen = new Signal(false);
  const openDrawer = (): void => backStack.openLayer(drawerOpen);
  const openSettings = (): void => backStack.openLayer(settingsOpen);

  lightbox.closed.on(closedPost => virtualGridHandle.scrollToIndex(postListFeed.posts.peek().findIndex(post => post.id === closedPost.id), "center"));
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, MOBILE_CSS, AUTOCOMPLETE_CSS, MOBILE_LIGHTBOX_CSS, MOBILE_POST_LIST_CSS]
      }, container.ownerDocument);

      viewport.lockZoom();
      viewport.pinDocument();
      hostPage.setHeaderVisible(false);
      hostPostList.setSidebarVisible(false);
      appRoot.mount(container);
      appRoot.element.append(render(container.ownerDocument, () => h(MobilePostListApp, {}, [
        h(PushDrawer, {
          label: "Menu",
          open: drawerOpen,
          drawer: h(MobilePostListDrawer, {
            version: scriptVersion,
            siteLinks: [
              ...(configuration.userLoggedIn ? [{ label: "Favorites", icon: "heart" as const, href: remotePages.favoritesUrl(favoritesOwnerId) }] : []),
              { label: "Account", icon: "user", href: remotePages.accountUrl() },
              { label: "Pools", icon: "layers", href: remotePages.poolsUrl() },
              { label: "Forum", icon: "message", href: remotePages.forumUrl() }
            ],
            pages: [
              { label: "Help", icon: "help", open: (): void => backStack.openLayer(helpOpen) },
              { label: "Settings", icon: "settings", open: openSettings }
            ]
          }),
          canSwipeOpen: () => backStack.layerCount === 0,
          onOpenChange: isOpen => (isOpen ? openDrawer() : backStack.back()),
          scheduler
        }, composeMobilePostListScreen({ searchQuery }, {
          postListService, postListFeed, mobilePostListPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, virtualGridHandle,
          sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused, remoteTagSuggestions, searchHistory, navigator, backStack,
          openLightbox: post => mobilePostListLightbox.open(post),
          openDrawer,
          openSettings
        })),
        mobilePostListLightbox.createView(),
        composeMobilePostListSettings({ mobilePostListPreferences, apiConnection, remotePages, open: settingsOpen, backStack, scheduler }),
        h(Page, { title: "Help", open: helpOpen, close: () => backStack.back() }, h(MobilePostListHelp, {})),
        h(MobileToast, { toastNotice, scheduler, shownDuration: TOAST_SHOWN_DURATION })
      ])).result);
      bindMobileAppearance(appRoot.element, { sharedPreferences, hostPage });
      bindKeyboardInsets(appRoot.element, { viewport });
      bindTouchPanGuard(appRoot.element);
      effect(() => hostPostList.reflectPage(postListFeed.pageIndexAtTop.value));
      backStack.load();
      postListService.load().catch(console.error);
      postListFeed.load();
      favoritesActions.added.on(postId => newFavoritePostIds.update(postIds => [postId, ...postIds.filter(id => id !== postId)]));
      favoritesActions.removed.on(postId => newFavoritePostIds.update(postIds => postIds.filter(id => id !== postId)));
      localFavorites.getAll().then(postIds => favoritesActions.markFavorited([...postIds, ...newFavoritePostIds.peek()]), console.error).then(() => {
        tagCategoryLibrary.fetchRemote().catch(console.error);
        tagCategoryLibrary.loadStored().catch(console.error);
      });
    }
  };
}
