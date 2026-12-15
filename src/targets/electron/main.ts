import { BrowserVisibilityObserver, DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION } from "@/adapters/browser/ports/visibility_observer/browser_visibility_observer";
import { DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, FrozenCobaltRemoteTagDictionary } from "@/adapters/frozen_cobalt/ports/remote_tag_dictionary/frozen_cobalt_remote_tag_dictionary";
import { DEFAULT_WORKER_IMAGE_DECODER_CONFIGURATION, WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";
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
import DECODING_WORKER_SCRIPT from "@/adapters/browser/image/decoding_worker.ts?inline";
import { DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_preview_aspect_ratio_prober";
import { Environment } from "@/core/boundary/environment/environment";
import { FallbackRemotePosts } from "@/core/boundary/ports/remote_posts/fallback_remote_posts";
import { FrozenCobaltClient } from "@/adapters/frozen_cobalt/client/frozen_cobalt_client";
import { FrozenCobaltRemotePosts } from "@/adapters/frozen_cobalt/ports/remote_posts/frozen_cobalt_remote_posts";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbLocalFavorites } from "@/adapters/browser/ports/local_favorites/indexed_db_local_favorites";
import { IndexedDbLocalPosts } from "@/adapters/browser/ports/local_posts/indexed_db_local_posts";
import { IndexedDbLocalSnippets } from "@/adapters/browser/ports/local_snippets/indexed_db_local_snippets";
import { IndexedDbLocalTagCategories } from "@/adapters/browser/ports/local_tag_categories/indexed_db_local_tag_categories";
import { MediaMinter } from "@/core/domain/media/media_minter";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { Rule34CdnClient } from "@/adapters/rule34_cdn/client/rule34_cdn_client";
import { Rule34CdnRemoteMedia } from "@/adapters/rule34_cdn/ports/remote_media/rule34_cdn_remote_media";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34RemoteFavorites } from "@/adapters/rule34/ports/remote_favorites/rule34_remote_favorites";
import { Rule34RemotePages } from "@/adapters/rule34/ports/remote_pages/rule34_remote_pages";
import { Rule34RemotePosts } from "@/adapters/rule34/ports/remote_posts/rule34_remote_posts";
import { claimBodyContent } from "@/adapters/browser/document/body_content_claimer";
import { decodeBitmap } from "@/adapters/browser/image/bitmap_decoder";
import { loadImageElement } from "@/adapters/browser/image/image_element_loader";
import { startBlobWorker } from "@/adapters/browser/worker/worker_utilities";

declare const USE_LOCAL_SERVER: boolean;
declare const FAVORITES_OWNER_ID: string;

const ENVIRONMENT: Environment = {
  appMode: "favorites",
  favoritesOwnerId: FAVORITES_OWNER_ID,
  ownsFavorites: true,
  blacklistedTags: [],
  colorScheme: "dark",
  device: "desktop",
  pointer: "hover",
  canvasBudget: "full",
  version: "playground"
};

function createFavoritesAppDependencies(): FavoritesAppDependencies {
  const scheduler = new BrowserScheduler();
  const randomSource = new BrowserRandomSource();
  const boundFetch = fetch.bind(globalThis);
  const workerImageDecoder = new WorkerImageDecoder(DEFAULT_WORKER_IMAGE_DECODER_CONFIGURATION, {
    startDecodingWorker: (): Worker => startBlobWorker(DECODING_WORKER_SCRIPT)
  });
  const rule34CdnClient = new Rule34CdnClient({
    rule34CdnImageDecoderConfiguration: DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION,
    rule34CdnPreviewAspectRatioProberConfiguration: DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION
  }, {
    fetch: boundFetch, fetchVideo: boundFetch, scheduler, loadImageElement, decodeBitmap,
    decodeInWorker: workerImageDecoder.decode.bind(workerImageDecoder)
  });
  const mintMedia: MediaMinter = file => rule34CdnClient.mintMediaFromUrl(file);
  const rule34Document = {
    isFirstFavoritesPage: (): boolean => false,
    keepPaginator: (): void => { },
    readFavoritesOwnerId: (): string => ENVIRONMENT.favoritesOwnerId
  };
  const rule34Client = new Rule34Client({ fetch: boundFetch, scheduler, mintMedia, rule34Document });
  const frozenCobaltClient = new FrozenCobaltClient({
    origin: USE_LOCAL_SERVER ? "http://localhost:8787" : "https://frozencobalt.stream",
    identity: { userId: ENVIRONMENT.favoritesOwnerId, version: ENVIRONMENT.version, platform: ENVIRONMENT.device }
  }, { scheduler, fetch: boundFetch });
  const indexedDbClient = new IndexedDbClient(APP_DATABASE_CONFIGURATION);
  return {
    localFavorites: new IndexedDbLocalFavorites({ ownerId: ENVIRONMENT.favoritesOwnerId }, indexedDbClient),
    localPosts: new IndexedDbLocalPosts(indexedDbClient),
    localSnippets: new IndexedDbLocalSnippets(indexedDbClient),
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagDictionary: new FrozenCobaltRemoteTagDictionary(DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, { scheduler, fetch: boundFetch }),
    storedValueStorage: new BrowserLocalKeyedValues(),
    remoteFavorites: new Rule34RemoteFavorites({ rule34Client, rule34Document, fetch: boundFetch, scheduler, randomSource }),
    remotePosts: new FallbackRemotePosts({
      primaryRemotePosts: new FrozenCobaltRemotePosts({
        frozenCobaltClient,
        mintMedia: file => rule34CdnClient.mintMediaFromParts(file),
        scheduler,
        randomSource
      }),
      fallbackRemotePosts: new Rule34RemotePosts({ rule34Client, scheduler, randomSource })
    }),
    remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient),
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION),
    remotePages: new Rule34RemotePages({ rule34Client, scheduler, randomSource }),
    scheduler,
    randomSource,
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
  userOwnsFavorites: ENVIRONMENT.ownsFavorites,
  userLoggedIn: true,
  blacklistedTags: ENVIRONMENT.blacklistedTags,
  favoritesOwnerId: ENVIRONMENT.favoritesOwnerId,
  colorScheme: ENVIRONMENT.colorScheme,
  scriptVersion: ENVIRONMENT.version
}, createFavoritesAppDependencies()).mount(claimBodyContent());
