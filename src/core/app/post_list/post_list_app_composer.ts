import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/commands/default_lightbox_key_bindings";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import LIGHTBOX_CSS from "@/core/features/lightbox/styles.css?inline";
import { LocalFavorites } from "@/core/boundary/ports/local_favorites/local_favorites";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MountableApp } from "@/core/app/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import POST_LIST_DOCK_CSS from "@/core/app/post_list/dock/post_list_dock.css?inline";
import POST_LIST_OVERLAY_CSS from "@/core/app/post_list/post_list_overlay.css?inline";
import POST_LIST_PAGER_BAR_CSS from "@/core/app/post_list/dock/post_list_pager_bar.css?inline";
import POST_LIST_WAIT_STATUS_CSS from "@/core/app/post_list/dock/post_list_wait_status.css?inline";
import { Post } from "@/core/domain/post/post";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostListApp } from "@/core/app/post_list/post_list_app";
import { PostListPager } from "@/core/app/post_list/post_list_pager";
import { PostListSequence } from "@/core/app/post_list/post_list_sequence";
import { RemoteFavorites } from "@/core/boundary/ports/remote_favorites/remote_favorites";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import TAG_SUGGESTER_CSS from "@/core/features/autocomplete/tag_suggester.css?inline";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { Toast } from "@/core/ui/components/toast/toast";
import { ToastNotice } from "@/core/ui/components/toast/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { applyKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { bindHostAppearance } from "@/core/app/host_appearance_binder";
import { composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { composePostListLightbox } from "@/core/app/post_list/lightbox/post_list_lightbox_composer";
import { composePostListOverlay } from "@/core/app/post_list/post_list_overlay_composer";
import { createAppStorage } from "@/core/app/storage/app_storage";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";

export interface PostListAppConfiguration {
  readonly colorScheme: ColorScheme;
  readonly userLoggedIn: boolean;
}

export interface PostListAppDependencies {
  remoteFavorites: Pick<RemoteFavorites, "add" | "remove">;
  localFavorites: Pick<LocalFavorites, "getAll" | "remove">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Viewport;
  scheduler: Scheduler;
  remoteMedia: RemoteMedia;
  remotePages: RemotePages;
  remotePostList: RemotePostList;
  storedValueStorage: StoredValueStorage;
  navigator: Navigator;
  fileSaver: FileSaver;
  clipboard: Clipboard;
  hostPage: HostPage;
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remoteTagCategories: RemoteTagCategories;
  remoteTagSuggestions: RemoteTagSuggestions;
}

export function composePostListApp(configuration: PostListAppConfiguration, dependencies: PostListAppDependencies): MountableApp {
  const {
    visibilityObserver, sizeObserver, viewport, scheduler, remoteMedia, remotePages, remotePostList, storedValueStorage, navigator, fileSaver, hostPage,
    remoteFavorites, localFavorites, clipboard, localTagCategories, remoteTagDictionary, remoteTagCategories, remoteTagSuggestions
  } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, configuration.colorScheme, hostPage);
  const { postList: postListPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["postList"]);
  const appState = createStoredTree(APP_STORAGE_SCHEMA.state, appStorage.state, ["postListDockCollapsed", "postListPageStripVisible"]);
  const { postListDockCollapsed, postListPageStripVisible } = appState;
  const gridPreferences = postListPreferences.grid;
  const initialPostListPage = remotePostList.readInitialPage();
  const postListService = createPostListService({ initialPostListPage }, { remotePostList, remoteMedia });
  const postListPager = new PostListPager({ initialPageIndex: initialPostListPage.index }, { postListService });
  const posts = computed(() => postListService.readPosts(postListPager.shownIndex.value) ?? []);
  const postListSequence = new PostListSequence({ pageSize: remotePostList.pageSize }, { postListService, postListPager });
  const virtualGridHandle = new VirtualGridHandle();
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const announce = (message: string): void => {
    toastNotice.value = { message };
  };
  const postActions = new PostActions({ remoteMedia, remotePages, navigator, fileSaver, clipboard, announce });
  const mediaResolver = new MediaResolver(media => remoteMedia.resolveMedia(media));
  const favoritesActions = new FavoritesActions({ favoritedByDefault: false, userLoggedIn: configuration.userLoggedIn }, {
    remoteFavorites, localFavorites,
    acceptsChanges: (): boolean => true
  });
  const tagCategoryLibrary = new TagCategoryLibrary({ localTagCategories, remoteTagDictionary, remoteTagCategories });
  const copyText = (text: string, message: string): void => {
    clipboard.write(text).then(() => announce(message), console.error);
  };
  const lightbox = composePostListLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions: postActions,
    lightboxKeyBindings: computed(() => applyKeyBindingOverrides(DEFAULT_LIGHTBOX_KEY_BINDINGS, sharedPreferences.lightboxKeyBindingOverrides.value)),
    locateItem: post => virtualGridHandle.locate(post.id),
    postListPreferences, favoritesActions, tagCategoryLibrary, navigator, remotePages, copyText, announce
  });

  lightbox.closed.on(closedPost => virtualGridHandle.scrollToIndex(posts.peek().findIndex(post => post.id === closedPost.id), "center"));

  const paused = lightbox.isPresent;
  const thumbnailLoader = new ThumbnailLoader(DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  const pinnedPostIds = computed((): ReadonlySet<string> => {
    const currentPost = lightbox.currentItem.value;
    return new Set(currentPost === undefined ? [] : [currentPost.id]);
  });
  const { thumbnailQuality, columnCount } = gridPreferences;
  const scrollContainer = null;
  const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
    visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
  });
  const readMedia = (post: Post): Media => mediaResolver.readMedia(post.id) ?? post.media;
  const renderApp = (): HTMLElement[] => h(PostListApp, {
    grid: composePostGrid<Post>({
      posts,
      changed: mediaResolver.corrected,
      pinnedPostIds,
      readMedia,
      readAspectRatio: readPostAspectRatio,
      virtualGridHandle,
      scrollContainer,
      sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
      prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
      gridSettings: gridPreferences,
      readTileFields: post => ({
        actions: [
          h(TileHeart, {
            favorited: computed(() => favoritesActions.isFavorited(post.id)),
            tileHeartVisibility: gridPreferences.tileHeartVisibility,
            marksFavorited: true,
            onFavoritedChange: favorited => {
              (favorited ? favoritesActions.add(post.id) : favoritesActions.remove(post.id)).catch(console.error);
            }
          })
        ],
        href: remotePages.postUrl(post.id),
        onPlainClick: () => lightbox.open(postListSequence, post)
      }),
      hoverIntentDependencies: {
        onRest: post => lightbox.prefetch(postListSequence, post),
        onScroll: () => lightbox.cancelPrefetch()
      }
    }),
    lightboxView: lightbox.createView(),
    overlay: composePostListOverlay({
      postListPager, postListService, remotePostList, remotePages, navigator, postListPreferences, postListDockCollapsed, postListPageStripVisible,
      remoteTagSuggestions, scheduler
    })
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(),
        themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()],
        appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, LIGHTBOX_CSS, POST_LIST_OVERLAY_CSS, POST_LIST_DOCK_CSS, POST_LIST_PAGER_BAR_CSS, POST_LIST_WAIT_STATUS_CSS, TAG_SUGGESTER_CSS]
      }, container.ownerDocument);

      appRoot.mount(container);
      appRoot.element.append(
        ...render(container.ownerDocument, renderApp).result,
        render(container.ownerDocument, () => h(Toast, { toastNotice, scheduler, shownDuration: 3_000 })).result
      );
      bindHostAppearance(appRoot.element, { sharedPreferences, hostPage });
      effect(() => hostPage.reflectSearchPage(postListPager.shownIndex.value));
      effect(() => hostPage.setSidebarVisible(postListPreferences.nativeSidebarVisible.value));
      effect(() => {
        const nativeHeaderMode = postListPreferences.nativeHeaderMode.value;

        hostPage.setHeaderVisible(nativeHeaderMode !== "hidden");
        hostPage.setHeaderSticky(nativeHeaderMode === "sticky");
      });
      postListService.load().catch(console.error);
      postListPager.load();
      localFavorites.getAll().then(postIds => favoritesActions.markFavorited(postIds), console.error);
      tagCategoryLibrary.fetchRemote().catch(console.error);
      tagCategoryLibrary.loadStored().catch(console.error);
    }
  };
}
