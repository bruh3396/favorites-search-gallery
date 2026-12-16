import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { PostListFeedEdge, PostListFeedEdgeProps } from "@/core/app/post_list/desktop/feed/post_list_feed_edge";
import { Signal, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import AUTOCOMPLETE_CSS from "@/core/features/autocomplete/styles.css?inline";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { Button } from "@/core/ui/components/shared/button/button";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/desktop/commands/default_lightbox_key_bindings";
import DESKTOP_CSS from "@/core/ui/components/desktop/styles.css?inline";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import LIGHTBOX_CSS from "@/core/features/lightbox/desktop/styles.css?inline";
import { LocalFavorites } from "@/core/boundary/ports/local_favorites/local_favorites";
import { LocalSnippets } from "@/core/boundary/ports/local_snippets/local_snippets";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MountableApp } from "@/core/app/shared/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import POST_LIST_CSS from "@/core/app/post_list/desktop/styles.css?inline";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { Post } from "@/core/domain/post/post";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostListApp } from "@/core/app/post_list/desktop/post_list_app";
import { PostListFeed } from "@/core/app/post_list/feed/post_list_feed";
import { PostListFeedSequence } from "@/core/app/post_list/feed/post_list_feed_sequence";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { PostListSequence } from "@/core/app/post_list/pager/post_list_sequence";
import { RemoteApiAccess } from "@/core/boundary/ports/remote_api_access/remote_api_access";
import { RemoteFavorites } from "@/core/boundary/ports/remote_favorites/remote_favorites";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { SAMPLE_SNIPPETS } from "@/core/app/shared/sample_snippets";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { Toast } from "@/core/ui/components/desktop/toast/toast";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { applyKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { bindHostAppearance } from "@/core/app/shared/host_appearance_binder";
import { composePostListLightbox } from "@/core/app/post_list/desktop/lightbox/post_list_lightbox_composer";
import { composePostListOverlay } from "@/core/app/post_list/desktop/overlay/post_list_overlay_composer";
import { composePostListPostGrid } from "@/core/app/post_list/desktop/post_list_post_grid_composer";
import { createApiConnection } from "@/core/features/api_connection/api_connection";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createCompletedFlag } from "@/core/app/shared/storage/completed_flag";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const EXTEND_DISTANCE = 1.5;

export interface PostListAppConfiguration {
  readonly colorScheme: ColorScheme;
  readonly userLoggedIn: boolean;
  readonly favoritesOwnerId: string;
  readonly scriptVersion: string;
}

export interface PostListAppDependencies {
  remoteFavorites: Pick<RemoteFavorites, "add" | "remove">;
  localFavorites: Pick<LocalFavorites, "getAll" | "remove">;
  localSnippets: LocalSnippets;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Viewport;
  scheduler: Scheduler;
  remoteMedia: RemoteMedia;
  remotePages: RemotePages;
  remotePostList: RemotePostList;
  remoteApiAccess: RemoteApiAccess;
  apiCredentials: StoredValue<string>;
  hostPostList: HostPostList;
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
    visibilityObserver, sizeObserver, viewport, scheduler, remoteMedia, remotePages, remotePostList, remoteApiAccess, apiCredentials,
    hostPostList, storedValueStorage, navigator, fileSaver, hostPage, remoteFavorites, localFavorites, localSnippets, clipboard, localTagCategories,
    remoteTagDictionary, remoteTagCategories, remoteTagSuggestions
  } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, configuration.colorScheme, hostPage);
  const { postList: postListPreferences } = createStoredTree(POST_LIST_APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["postList"]);
  const { postListDockCollapsed, postListPageStripVisible } = createStoredTree(
    POST_LIST_APP_STORAGE_SCHEMA.state,
    appStorage.state,
    ["postListDockCollapsed", "postListPageStripVisible"]
  );
  const { postListSearchHistory } = createStoredTree(POST_LIST_STORAGE_SCHEMA.state, appStorage.state, ["postListSearchHistory"]);
  const { newFavorites, completedOneTimeActions } = createStoredTree(
    SHARED_STORAGE_SCHEMA.state,
    appStorage.state,
    ["newFavorites", "completedOneTimeActions"]
  );
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: postListSearchHistory });
  const { postIds: newFavoritePostIds } = newFavorites.get(configuration.favoritesOwnerId);
  const { grid: postListGridPreferences } = postListPreferences;
  const { pageSize, searchQuery, initialPageIndex } = hostPostList;
  const initialPostListPage = hostPostList.readInitialPage();
  const apiConnection = createApiConnection({ apiCredentials, remoteApiAccess, remotePages });
  const apiViewOpen = new Signal(false);
  const createApiPrompt = (): HTMLElement => h("div", { hidden: computed(() => !apiConnection.connectable.value) }, h(Button, {
    icon: "bolt", label: "Connect API for Faster Loading", emphasis: "filled",
    onClick: () => {
      apiViewOpen.value = true;
    }
  }));
  const postListService = createPostListService({ initialPageIndex, initialPostListPage, searchQuery }, { remotePostList, remoteMedia });
  const postListPager = new PostListPager({ initialPageIndex }, { postListService });
  const postListSequence = new PostListSequence({ pageSize }, { postListService, postListPager });
  const virtualGridHandle = new VirtualGridHandle();
  const { infiniteScrollEnabled } = postListPreferences;
  const postListFeed = new PostListFeed({ initialPageIndex, extendDistance: EXTEND_DISTANCE }, {
    postListService, virtualGridHandle, scheduler
  });
  const postListFeedSequence = new PostListFeedSequence({ pageSize }, { postListFeed });
  const mediaSequence = computed((): MediaSequence<Post> => (infiniteScrollEnabled.value ? postListFeedSequence : postListSequence));
  const posts = computed(() => (infiniteScrollEnabled.value ? postListFeed.posts.value : postListService.readPosts(postListPager.shownIndex.value) ?? []));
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
  const snippetLibrary = new SnippetLibrary({ sampleSnippets: SAMPLE_SNIPPETS }, {
    localSnippets, scheduler, sampleSnippetsSeeded: createCompletedFlag(completedOneTimeActions, "sampleSnippets")
  });
  const copyText = (text: string, message: string): void => {
    clipboard.write(text).then(() => announce(message), console.error);
  };
  const postListLightbox = composePostListLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions: postActions,
    lightboxKeyBindings: computed(() => applyKeyBindingOverrides(DEFAULT_LIGHTBOX_KEY_BINDINGS, sharedPreferences.lightboxKeyBindingOverrides.value)),
    locateItem: post => virtualGridHandle.locate(post.id),
    postListPreferences, favoritesActions, tagCategoryLibrary, navigator, remotePages, copyText, announce
  });
  const { lightbox } = postListLightbox;

  lightbox.closed.on(closedPost => virtualGridHandle.scrollToIndex(posts.peek().findIndex(post => post.id === closedPost.id), "center"));

  const paused = lightbox.isPresent;
  const thumbnailLoader = new ThumbnailLoader(DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });
  const pinnedPostIds = computed((): ReadonlySet<string> => {
    const currentPost = lightbox.currentItem.value;
    return new Set(currentPost === undefined ? [] : [currentPost.id]);
  });
  const renderApp = (): HTMLElement[] => h(PostListApp, {
    feedStart: h("div", { hidden: computed(() => !infiniteScrollEnabled.value || !postListFeed.hasPagesBefore.value) }, h(PostListFeedEdge, {
      status: new Signal<PostListFeedEdgeProps["status"]["value"]>("loading")
    })),
    grid: composePostListPostGrid({
      posts,
      originIndex: computed(() => (infiniteScrollEnabled.value ? postListFeed.originIndex.value : 0)),
      postListGridPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, navigator,
      tagCategoryLibrary, postActions,
      openLightbox: post => lightbox.open(mediaSequence.peek(), post),
      prefetchLightbox: post => lightbox.prefetch(mediaSequence.peek(), post),
      cancelLightboxPrefetch: () => lightbox.cancelPrefetch(),
      virtualGridHandle, scrollContainer: null, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
    }),
    feedEnd: h("div", { hidden: computed(() => !infiniteScrollEnabled.value) }, h(PostListFeedEdge, {
      status: computed(() => (postListFeed.reachedEnd.value ? "end" : "loading")),
      promptChild: createApiPrompt()
    })),
    lightboxView: postListLightbox.createView(),
    waiting: computed(() => postListPager.awaitedIndex.value !== null),
    overlay: composePostListOverlay({ scriptVersion: configuration.scriptVersion }, {
      postListPager, postListService, hostPostList, remotePages, apiConnection, apiViewOpen, createApiPrompt, navigator, postListPreferences,
      postListDockCollapsed, postListPageStripVisible, virtualGridHandle, remoteTagSuggestions, snippetLibrary, scheduler, searchHistory
    })
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(),
        themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()],
        appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, DESKTOP_CSS, LIGHTBOX_CSS, AUTOCOMPLETE_CSS, POST_LIST_CSS]
      }, container.ownerDocument);

      appRoot.mount(container);
      appRoot.element.append(
        ...render(container.ownerDocument, renderApp).result,
        render(container.ownerDocument, () => h(Toast, { toastNotice, scheduler, shownDuration: 3_000 })).result
      );
      bindHostAppearance(appRoot.element, { sharedPreferences, hostPage });
      effect(() => hostPostList.reflectPage(postListPager.shownIndex.value));
      effect(() => {
        const currentPost = lightbox.currentItem.value;

        if (currentPost === undefined || infiniteScrollEnabled.peek()) {
          return;
        }
        const pageIndex = untracked(() => postListPager.findNearbyPageIndex(currentPost.id));

        if (pageIndex !== undefined && pageIndex !== postListPager.shownIndex.peek()) {
          postListPager.goTo(pageIndex).catch(console.error);
        }
      });
      effect(() => {
        if (lightbox.isPresent.value) {
          viewport.lockScroll();
        } else {
          viewport.unlockScroll();
        }
      });
      let previousShownIndex = postListPager.shownIndex.peek();

      effect(() => {
        const shownIndex = postListPager.shownIndex.value;
        const isFollowingScroll = infiniteScrollEnabled.peek() && shownIndex === postListFeed.pageIndexAtTop.peek();

        if (shownIndex !== previousShownIndex && !isFollowingScroll && virtualGridHandle.viewportTop.peek() > 0) {
          virtualGridHandle.scrollToFraction(0);
        }
        previousShownIndex = shownIndex;
      });
      effect(() => {
        if (infiniteScrollEnabled.value) {
          postListPager.reflect(postListFeed.pageIndexAtTop.value);
        }
      });
      let stopPostListFeed: (() => void) | undefined;

      effect(() => {
        if (infiniteScrollEnabled.value) {
          postListFeed.goTo(postListPager.shownIndex.peek());
          stopPostListFeed = postListFeed.load();
        } else {
          stopPostListFeed?.();
          stopPostListFeed = undefined;
        }
        hostPostList.setPaginatorVisible(!infiniteScrollEnabled.value);
      });
      effect(() => hostPostList.setSidebarVisible(postListPreferences.nativeSidebarVisible.value));
      effect(() => {
        const nativeHeaderMode = postListPreferences.nativeHeaderMode.value;

        hostPage.setHeaderVisible(nativeHeaderMode !== "hidden");
        hostPage.setHeaderSticky(nativeHeaderMode === "sticky");
      });
      postListService.load().catch(console.error);
      postListPager.load();
      favoritesActions.added.on(postId => newFavoritePostIds.update(postIds => [postId, ...postIds.filter(id => id !== postId)]));
      favoritesActions.removed.on(postId => newFavoritePostIds.update(postIds => postIds.filter(id => id !== postId)));
      localFavorites.getAll().then(postIds => favoritesActions.markFavorited([...postIds, ...newFavoritePostIds.peek()]), console.error).then(() => {
        tagCategoryLibrary.fetchRemote().catch(console.error);
        tagCategoryLibrary.loadStored().catch(console.error);
        snippetLibrary.load().catch(console.error);
      });
    }
  };
}
