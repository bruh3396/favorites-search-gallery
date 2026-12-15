import { BrowserVisibilityObserver, DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION } from "@/adapters/browser/ports/visibility_observer/browser_visibility_observer";
import { FavoritesAppDependencies, composeFavoritesApp } from "@/core/app/favorites/desktop/favorites_app_composer";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { BrowserClipboard } from "@/adapters/browser/ports/clipboard/browser_clipboard";
import { BrowserConfirmer } from "@/adapters/browser/ports/confirmer/browser_confirmer";
import { BrowserFileSaver } from "@/adapters/browser/ports/file_saver/browser_file_saver";
import { BrowserLocalKeyedValues } from "@/adapters/browser/ports/local_keyed_values/browser_local_keyed_values";
import { BrowserNavigator } from "@/adapters/browser/ports/navigator/browser_navigator";
import { BrowserRandomSource } from "@/adapters/browser/ports/random_source/browser_random_source";
import { BrowserScheduler } from "@/adapters/browser/ports/scheduler/browser_scheduler";
import { BrowserSizeObserver } from "@/adapters/browser/ports/size_observer/browser_size_observer";
import { BrowserViewport } from "@/adapters/browser/ports/viewport/browser_viewport";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbLocalFavorites } from "@/adapters/browser/ports/local_favorites/indexed_db_local_favorites";
import { IndexedDbLocalPosts } from "@/adapters/browser/ports/local_posts/indexed_db_local_posts";
import { IndexedDbLocalSnippets } from "@/adapters/browser/ports/local_snippets/indexed_db_local_snippets";
import { IndexedDbLocalTagCategories } from "@/adapters/browser/ports/local_tag_categories/indexed_db_local_tag_categories";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryRemoteFavorites } from "@/adapters/memory/ports/remote_favorites/memory_remote_favorites";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePosts } from "@/adapters/memory/ports/remote_posts/memory_remote_posts";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { claimBodyContent } from "@/adapters/browser/document/body_content_claimer";
import { createSamplePosts } from "@/targets/demo/sample_posts";
import { readBrowserColorScheme } from "@/adapters/browser/environment/browser_color_scheme_reader";

declare const SCRIPT_VERSION: string;

const SAMPLE_POST_COUNT = 300;
const FAVORITES_OWNER_ID = "demo";
const FAVORITES_PAGE_SIZE = 50;

function createDemoDependencies(): FavoritesAppDependencies {
  const memoryClient = new MemoryClient(createSamplePosts(SAMPLE_POST_COUNT));
  const indexedDbClient = new IndexedDbClient(APP_DATABASE_CONFIGURATION);
  return {
    localFavorites: new IndexedDbLocalFavorites({ ownerId: FAVORITES_OWNER_ID }, indexedDbClient),
    localPosts: new IndexedDbLocalPosts(indexedDbClient),
    localSnippets: new IndexedDbLocalSnippets(indexedDbClient),
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagDictionary: new MemoryRemoteTagDictionary(),
    storedValueStorage: new BrowserLocalKeyedValues(),
    remoteFavorites: new MemoryRemoteFavorites({ pageSize: FAVORITES_PAGE_SIZE }, memoryClient),
    remotePosts: new MemoryRemotePosts(memoryClient),
    remoteMedia: new MemoryRemoteMedia(),
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION),
    remotePages: new MemoryRemotePages(memoryClient),
    scheduler: new BrowserScheduler(),
    randomSource: new BrowserRandomSource(),
    sizeObserver: new BrowserSizeObserver(),

    viewport: new BrowserViewport(),
    navigator: new BrowserNavigator(),
    fileSaver: new BrowserFileSaver(document),
    clipboard: new BrowserClipboard(navigator.clipboard),
    confirmer: new BrowserConfirmer(),
    hostPage: new MemoryHostPage()
  };
}

composeFavoritesApp({
  userOwnsFavorites: true,
  userLoggedIn: true,
  blacklistedTags: [],
  favoritesOwnerId: FAVORITES_OWNER_ID,
  colorScheme: readBrowserColorScheme(),
  scriptVersion: SCRIPT_VERSION
}, createDemoDependencies()).mount(claimBodyContent());
