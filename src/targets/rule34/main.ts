import { BrowserVisibilityObserver, DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION } from "@/adapters/browser/ports/visibility_observer/browser_visibility_observer";
import { DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, FrozenCobaltRemoteTagDictionary } from "@/adapters/frozen_cobalt/ports/remote_tag_dictionary/frozen_cobalt_remote_tag_dictionary";
import { DEFAULT_WORKER_IMAGE_DECODER_CONFIGURATION, WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { AppMode } from "@/core/boundary/environment/app_mode";
import { BrowserClipboard } from "@/adapters/browser/ports/clipboard/browser_clipboard";
import { BrowserConfirmer } from "@/adapters/browser/ports/confirmer/browser_confirmer";
import { BrowserFileSaver } from "@/adapters/browser/ports/file_saver/browser_file_saver";
import { BrowserHistory } from "@/adapters/browser/ports/history/browser_history";
import { BrowserLocalKeyedValues } from "@/adapters/browser/ports/local_keyed_values/browser_local_keyed_values";
import { BrowserNavigator } from "@/adapters/browser/ports/navigator/browser_navigator";
import { BrowserRandomSource } from "@/adapters/browser/ports/random_source/browser_random_source";
import { BrowserScheduler } from "@/adapters/browser/ports/scheduler/browser_scheduler";
import { BrowserSizeObserver } from "@/adapters/browser/ports/size_observer/browser_size_observer";
import { BrowserViewport } from "@/adapters/browser/ports/viewport/browser_viewport";
import DECODING_WORKER_SCRIPT from "@/adapters/browser/image/decoding_worker.ts?inline";
import { DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_preview_aspect_ratio_prober";
import { Device } from "@/core/boundary/environment/device";
import { Environment } from "@/core/boundary/environment/environment";
import { FallbackRemotePostList } from "@/core/boundary/ports/remote_post_list/fallback_remote_post_list";
import { FallbackRemotePosts } from "@/core/boundary/ports/remote_posts/fallback_remote_posts";
import { FrozenCobaltClient } from "@/adapters/frozen_cobalt/client/frozen_cobalt_client";
import { FrozenCobaltRemotePosts } from "@/adapters/frozen_cobalt/ports/remote_posts/frozen_cobalt_remote_posts";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbLocalFavorites } from "@/adapters/browser/ports/local_favorites/indexed_db_local_favorites";
import { IndexedDbLocalPosts } from "@/adapters/browser/ports/local_posts/indexed_db_local_posts";
import { IndexedDbLocalSnippets } from "@/adapters/browser/ports/local_snippets/indexed_db_local_snippets";
import { IndexedDbLocalTagCategories } from "@/adapters/browser/ports/local_tag_categories/indexed_db_local_tag_categories";
import { LocalKeyedValues } from "@/core/boundary/ports/local_keyed_values/local_keyed_values";
import { Media } from "@/core/domain/media/media";
import { MediaMinter } from "@/core/domain/media/media_minter";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { RandomSource } from "@/core/utils/random/random_source";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { Rule34ApiClient } from "@/adapters/rule34_api/client/rule34_api_client";
import { Rule34ApiRemoteApiAccess } from "@/adapters/rule34_api/ports/remote_api_access/rule34_api_remote_api_access";
import { Rule34ApiRemotePostList } from "@/adapters/rule34_api/ports/remote_post_list/rule34_api_remote_post_list";
import { Rule34CdnClient } from "@/adapters/rule34_cdn/client/rule34_cdn_client";
import { Rule34CdnRemoteMedia } from "@/adapters/rule34_cdn/ports/remote_media/rule34_cdn_remote_media";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34Document } from "@/adapters/rule34/document/rule34_document";
import { Rule34HostPage } from "@/adapters/rule34/ports/host_page/rule34_host_page";
import { Rule34HostPostList } from "@/adapters/rule34/ports/host_post_list/rule34_host_post_list";
import { Rule34PageName } from "@/adapters/rule34/document/rule34_page_name";
import { Rule34RemoteFavorites } from "@/adapters/rule34/ports/remote_favorites/rule34_remote_favorites";
import { Rule34RemotePages } from "@/adapters/rule34/ports/remote_pages/rule34_remote_pages";
import { Rule34RemotePostList } from "@/adapters/rule34/ports/remote_post_list/rule34_remote_post_list";
import { Rule34RemotePosts } from "@/adapters/rule34/ports/remote_posts/rule34_remote_posts";
import { Rule34RemoteTagCategories } from "@/adapters/rule34/ports/remote_tag_categories/rule34_remote_tag_categories";
import { Rule34RemoteTagSuggestions } from "@/adapters/rule34/ports/remote_tag_suggestions/rule34_remote_tag_suggestions";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { Scheduler } from "@/core/utils/time/scheduler";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { UnavailableRemotePosts } from "@/core/boundary/ports/remote_posts/unavailable_remote_posts";
import { V1Storage } from "@/adapters/browser/v1_storage/v1_storage";
import { V1StorageMigration } from "@/adapters/browser/v1_storage/v1_storage_migration";
import { claimBodyContent } from "@/adapters/browser/document/body_content_claimer";
import { composeFavoritesApp } from "@/core/app/favorites/desktop/favorites_app_composer";
import { composeMobileFavoritesApp } from "@/core/app/favorites/mobile/mobile_favorites_app_composer";
import { composeMobilePostListApp } from "@/core/app/post_list/mobile/mobile_post_list_app_composer";
import { composePostListApp } from "@/core/app/post_list/desktop/post_list_app_composer";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { decodeBitmap } from "@/adapters/browser/image/bitmap_decoder";
import { gmFetch } from "@/adapters/userscript/gm_fetch";
import { loadImageElement } from "@/adapters/browser/image/image_element_loader";
import { migrateV1Preferences } from "@/core/app/v1_preferences_migrator";
import { readBrowserEnvironment } from "@/adapters/browser/environment/browser_environment_reader";
import { startBlobWorker } from "@/adapters/browser/worker/worker_utilities";

declare const SCRIPT_VERSION: string;
declare const USE_LOCAL_SERVER: boolean;
// eslint-disable-next-line @typescript-eslint/naming-convention -- Tampermonkey's global
declare const GM_xmlhttpRequest: unknown;

interface Rule34Dependencies {
  fetch: typeof fetch;
  scheduler: Scheduler;
  randomSource: RandomSource;
  mintMedia: MediaMinter;
  rule34Client: Rule34Client;
  rule34Document: Rule34Document;
  rule34CdnClient: Rule34CdnClient;
  hostPage: Rule34HostPage;
  localKeyedValues: LocalKeyedValues;
  v1Storage: V1Storage;
}

type StartApp = (environment: Environment, rule34Dependencies: Rule34Dependencies, userId: string) => void;

const APPS: Record<AppMode, Record<Device, StartApp>> = {
  favorites: { desktop: startFavoritesApp, mobile: startMobileFavoritesApp },
  postList: { desktop: startPostListApp, mobile: startMobilePostListApp }
};

const MODES: Record<Rule34PageName, AppMode> = {
  favorites: "favorites",
  postList: "postList"
};

function readAppMode(rule34Document: Rule34Document): AppMode {
  const pageName = rule34Document.readPageName();

  if (pageName === null) {
    throw new Error(`Unsupported page: ${location.href}`);
  }
  return MODES[pageName];
}

function readEnvironment(appMode: AppMode, rule34Document: Rule34Document, userId: string): Environment {
  return {
    version: SCRIPT_VERSION,
    ...readBrowserEnvironment(),
    appMode,
    favoritesOwnerId: appMode === "favorites" ? rule34Document.readFavoritesOwnerId() : userId,
    ownsFavorites: appMode === "favorites" && rule34Document.hasRemoveButtons(),
    blacklistedTags: rule34Document.readTagBlacklist(),
    colorScheme: rule34Document.readColorScheme()
  };
}

function readUserId(appMode: AppMode, { rule34Document, rule34Client }: Pick<Rule34Dependencies, "rule34Document" | "rule34Client">): Promise<string> {
  const userId = rule34Document.readUserId();

  if (userId !== "" || appMode === "postList") {
    return Promise.resolve(userId);
  }
  return rule34Client.fetchUserId().catch(() => "");
}

function createRule34Dependencies(appMode: AppMode, rule34Document: Rule34Document): Rule34Dependencies {
  const scheduler = new BrowserScheduler();
  const randomSource = new BrowserRandomSource();
  const boundFetch = window.fetch.bind(window);
  const workerImageDecoder = new WorkerImageDecoder(DEFAULT_WORKER_IMAGE_DECODER_CONFIGURATION, {
    startDecodingWorker: (): Worker => startBlobWorker(DECODING_WORKER_SCRIPT)
  });
  const rule34CdnClient = new Rule34CdnClient({
    rule34CdnImageDecoderConfiguration: DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION,
    rule34CdnPreviewAspectRatioProberConfiguration: DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION
  }, {
    fetch: boundFetch, fetchVideo: typeof GM_xmlhttpRequest === "function" ? gmFetch : boundFetch, scheduler, loadImageElement, decodeBitmap,
    decodeInWorker: workerImageDecoder.decode.bind(workerImageDecoder)
  });
  const mintMedia: MediaMinter = file => rule34CdnClient.mintMediaFromUrl(file);
  const rule34Client = new Rule34Client({ fetch: boundFetch, scheduler, mintMedia, rule34Document });
  const hostPage = new Rule34HostPage({ appMode }, { rule34Document, claimBodyContent });
  const localKeyedValues = new BrowserLocalKeyedValues();
  return {
    fetch: boundFetch, scheduler, randomSource, mintMedia, rule34Client, rule34Document, rule34CdnClient,
    hostPage, localKeyedValues, v1Storage: new V1Storage({ mintMedia, localKeyedValues })
  };
}

function createFrozenCobaltClient(
  environment: Pick<Environment, "version" | "device">,
  userId: string,
  { fetch, scheduler }: Pick<Rule34Dependencies, "fetch" | "scheduler">
): FrozenCobaltClient {
  return new FrozenCobaltClient({
    origin: USE_LOCAL_SERVER ? "http://localhost:8787" : "https://frozencobalt.stream",
    identity: { userId, version: environment.version, platform: environment.device }
  }, { scheduler, fetch });
}

function startRemotePosts(
  environment: Pick<Environment, "version" | "device">,
  userId: string,
  { fetch, scheduler, randomSource, rule34Client, rule34CdnClient }: Pick<Rule34Dependencies,
    "fetch" | "scheduler" | "randomSource" | "rule34Client" | "rule34CdnClient">
): RemotePosts {
  if (userId === "") {
    return new UnavailableRemotePosts();
  }
  const frozenCobaltClient = createFrozenCobaltClient(environment, userId, { fetch, scheduler });

  frozenCobaltClient.ping();
  return new FallbackRemotePosts({
    primaryRemotePosts: new FrozenCobaltRemotePosts({
      frozenCobaltClient,
      mintMedia: (file): Media => rule34CdnClient.mintMediaFromParts(file),
      scheduler,
      randomSource
    }),
    fallbackRemotePosts: new Rule34RemotePosts({ rule34Client, scheduler, randomSource })
  });
}

function startFavoritesApp(environment: Environment, rule34Dependencies: Rule34Dependencies, userId: string): void {
  const {
    fetch, scheduler, randomSource, rule34Client, rule34Document, rule34CdnClient, hostPage, localKeyedValues, v1Storage
  } = rule34Dependencies;
  const indexedDbClient = new IndexedDbClient(APP_DATABASE_CONFIGURATION, new V1StorageMigration(v1Storage));
  const remotePosts = startRemotePosts(environment, userId, { fetch, scheduler, randomSource, rule34Client, rule34CdnClient });

  composeFavoritesApp({
    userOwnsFavorites: environment.ownsFavorites,
    userLoggedIn: userId !== "",
    blacklistedTags: environment.blacklistedTags,
    favoritesOwnerId: environment.favoritesOwnerId,
    colorScheme: environment.colorScheme,
    scriptVersion: environment.version
  }, {
    scheduler,
    randomSource,
    storedValueStorage: localKeyedValues,
    hostPage,
    sizeObserver: new BrowserSizeObserver(),

    viewport: new BrowserViewport(),
    navigator: new BrowserNavigator(),
    fileSaver: new BrowserFileSaver(document),
    clipboard: new BrowserClipboard(navigator.clipboard),
    confirmer: new BrowserConfirmer(),
    localFavorites: new IndexedDbLocalFavorites({ ownerId: environment.favoritesOwnerId }, indexedDbClient),
    localPosts: new IndexedDbLocalPosts(indexedDbClient),
    localSnippets: new IndexedDbLocalSnippets(indexedDbClient),
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagDictionary: new FrozenCobaltRemoteTagDictionary(DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, { scheduler, fetch }),
    remoteFavorites: new Rule34RemoteFavorites({ rule34Client, rule34Document, fetch, scheduler, randomSource }),
    remotePosts,
    remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient),
    remotePages: new Rule34RemotePages({ rule34Client, scheduler, randomSource }),
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION)
  }).mount(hostPage.claimContent());
}

function startMobileFavoritesApp(environment: Environment, rule34Dependencies: Rule34Dependencies, userId: string): void {
  const {
    fetch, scheduler, randomSource, rule34Client, rule34Document, rule34CdnClient, hostPage, localKeyedValues, v1Storage
  } = rule34Dependencies;
  const indexedDbClient = new IndexedDbClient(APP_DATABASE_CONFIGURATION, new V1StorageMigration(v1Storage));

  composeMobileFavoritesApp({
    userOwnsFavorites: environment.ownsFavorites,
    userLoggedIn: userId !== "",
    blacklistedTags: environment.blacklistedTags,
    favoritesOwnerId: environment.favoritesOwnerId,
    colorScheme: environment.colorScheme,
    scriptVersion: environment.version
  }, {
    scheduler,
    randomSource,
    storedValueStorage: localKeyedValues,
    hostPage,
    history: new BrowserHistory(),
    navigator: new BrowserNavigator(),
    fileSaver: new BrowserFileSaver(document),
    clipboard: new BrowserClipboard(navigator.clipboard),
    sizeObserver: new BrowserSizeObserver(),
    viewport: new BrowserViewport(),
    localFavorites: new IndexedDbLocalFavorites({ ownerId: environment.favoritesOwnerId }, indexedDbClient),
    localPosts: new IndexedDbLocalPosts(indexedDbClient),
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagDictionary: new FrozenCobaltRemoteTagDictionary(DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, { scheduler, fetch }),
    remoteFavorites: new Rule34RemoteFavorites({ rule34Client, rule34Document, fetch, scheduler, randomSource }),
    remotePosts: startRemotePosts(environment, userId, { fetch, scheduler, randomSource, rule34Client, rule34CdnClient }),
    remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient),
    remotePages: new Rule34RemotePages({ rule34Client, scheduler, randomSource }),
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION)
  }).mount(hostPage.claimContent());
}

interface PostListPorts {
  readonly apiCredentials: StoredValue<string>;
  readonly rule34ApiClient: Rule34ApiClient;
  readonly remotePostList: RemotePostList;
  readonly hostPostList: Rule34HostPostList;
  readonly indexedDbClient: IndexedDbClient<AppDatabaseStoreName>;
}

function startPostListPorts(environment: Environment, {
  fetch, mintMedia, rule34Client, rule34Document, localKeyedValues, scheduler, v1Storage
}: Rule34Dependencies): PostListPorts | undefined {
  const { shared: sharedPreferences } = createStoredTree(SHARED_STORAGE_SCHEMA.preferences, createAppStorage(localKeyedValues).preferences, ["shared"]);
  const { postListEnabled } = sharedPreferences;

  rule34Document.addSidebarSwitch({
    label: "Favorites Search Gallery",
    checked: postListEnabled.peek(),
    onToggle: (checked): void => {
      postListEnabled.set(checked);
      location.reload();
    }
  });

  if (!postListEnabled.peek()) {
    return undefined;
  }
  const { apiCredentials } = sharedPreferences;
  const rule34ApiClient = new Rule34ApiClient({ fetch, mintMedia });
  const remotePostList = new FallbackRemotePostList({
    primaryRemotePostList: new Rule34ApiRemotePostList({
      pageSize: RULE34_PAGE_SIZE.postList,
      blacklistedTags: environment.blacklistedTags,
      isAiFilterEnabled: rule34Document.isAiFilterEnabled()
    }, {
      rule34ApiClient,
      readApiCredentials: (): string => apiCredentials.peek(),
      onRejected: (rejectedApiCredentials): void => {
        if (apiCredentials.peek() === rejectedApiCredentials) {
          apiCredentials.set("");
        }
      },
      scheduler
    }),
    fallbackRemotePostList: new Rule34RemotePostList({ rule34Client, scheduler })
  });
  return {
    apiCredentials,
    rule34ApiClient,
    remotePostList,
    hostPostList: new Rule34HostPostList({ rule34Client, rule34Document }),
    indexedDbClient: new IndexedDbClient(APP_DATABASE_CONFIGURATION, new V1StorageMigration(v1Storage))
  };
}

function startPostListApp(environment: Environment, rule34Dependencies: Rule34Dependencies, userId: string): void {
  const postListPorts = startPostListPorts(environment, rule34Dependencies);

  if (postListPorts === undefined) {
    return;
  }
  const { fetch, hostPage, rule34Client, rule34CdnClient, rule34Document, randomSource, localKeyedValues, scheduler } = rule34Dependencies;
  const { apiCredentials, rule34ApiClient, remotePostList, hostPostList, indexedDbClient } = postListPorts;

  composePostListApp({
    colorScheme: environment.colorScheme, userLoggedIn: userId !== "", favoritesOwnerId: environment.favoritesOwnerId, scriptVersion: environment.version
  }, {
    remoteFavorites: new Rule34RemoteFavorites({ rule34Client, rule34Document, fetch, scheduler, randomSource }),
    localFavorites: new IndexedDbLocalFavorites({ ownerId: environment.favoritesOwnerId }, indexedDbClient),
    localSnippets: new IndexedDbLocalSnippets(indexedDbClient),
    scheduler,
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION),
    sizeObserver: new BrowserSizeObserver(),

    viewport: new BrowserViewport(),
    remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient),
    remotePages: new Rule34RemotePages({ rule34Client, scheduler, randomSource }),
    remotePostList,
    remoteApiAccess: new Rule34ApiRemoteApiAccess({ rule34ApiClient }),
    apiCredentials,
    hostPostList,
    storedValueStorage: localKeyedValues,
    navigator: new BrowserNavigator(),
    fileSaver: new BrowserFileSaver(document),
    clipboard: new BrowserClipboard(navigator.clipboard),
    hostPage,
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagCategories: new Rule34RemoteTagCategories({ fetch }),
    remoteTagSuggestions: new Rule34RemoteTagSuggestions({ fetch }),
    remoteTagDictionary: new FrozenCobaltRemoteTagDictionary(DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, { scheduler, fetch })
  }).mount(hostPage.claimContent());
}

function startMobilePostListApp(environment: Environment, rule34Dependencies: Rule34Dependencies, userId: string): void {
  const postListPorts = startPostListPorts(environment, rule34Dependencies);

  if (postListPorts === undefined) {
    return;
  }
  const { fetch, hostPage, rule34Client, rule34CdnClient, rule34Document, randomSource, localKeyedValues, scheduler } = rule34Dependencies;
  const { apiCredentials, rule34ApiClient, remotePostList, hostPostList, indexedDbClient } = postListPorts;

  composeMobilePostListApp({
    colorScheme: environment.colorScheme, userLoggedIn: userId !== "", favoritesOwnerId: environment.favoritesOwnerId, scriptVersion: environment.version
  }, {
    remoteFavorites: new Rule34RemoteFavorites({ rule34Client, rule34Document, fetch, scheduler, randomSource }),
    localFavorites: new IndexedDbLocalFavorites({ ownerId: environment.favoritesOwnerId }, indexedDbClient),
    visibilityObserver: new BrowserVisibilityObserver(DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION),
    sizeObserver: new BrowserSizeObserver(),
    viewport: new BrowserViewport(),
    scheduler,
    remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient),
    remotePages: new Rule34RemotePages({ rule34Client, scheduler, randomSource }),
    remotePostList,
    remoteApiAccess: new Rule34ApiRemoteApiAccess({ rule34ApiClient }),
    remoteTagSuggestions: new Rule34RemoteTagSuggestions({ fetch }),
    apiCredentials,
    hostPostList,
    hostPage,
    storedValueStorage: localKeyedValues,
    history: new BrowserHistory(),
    navigator: new BrowserNavigator(),
    fileSaver: new BrowserFileSaver(document),
    clipboard: new BrowserClipboard(navigator.clipboard),
    localTagCategories: new IndexedDbLocalTagCategories(indexedDbClient),
    remoteTagDictionary: new FrozenCobaltRemoteTagDictionary(DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION, { scheduler, fetch }),
    remoteTagCategories: new Rule34RemoteTagCategories({ fetch })
  }).mount(hostPage.claimContent());
}

async function main(): Promise<void> {
  const rule34Document = new Rule34Document({ pageWindow: window });
  const appMode = readAppMode(rule34Document);
  const rule34Dependencies = createRule34Dependencies(appMode, rule34Document);

  migrateV1Preferences(rule34Dependencies.localKeyedValues);
  const userId = await readUserId(appMode, rule34Dependencies);

  const environment = readEnvironment(appMode, rule34Document, userId);

  APPS[appMode][environment.device](environment, rule34Dependencies, userId);
}

main();
