import { DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION, ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import FAVORITES_RESULT_COUNT_CSS from "@/core/app/mobile_favorites/favorites_result_count.css?inline";
import { FavoritesResultCount } from "@/core/app/mobile_favorites/favorites_result_count";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import MOBILE_FAVORITES_APP_CSS from "@/core/app/mobile_favorites/mobile_favorites_app.css?inline";
import MOBILE_FAVORITES_SEARCH_PANEL_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_panel.css?inline";
import { MobileFavoritesApp } from "@/core/app/mobile_favorites/mobile_favorites_app";
import { MountableApp } from "@/core/app/mountable_app";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { ScrapedTagRepairer } from "@/core/features/favorites/load/scraped_tag_repairer";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TabPanel } from "@/core/ui/components/tabs/tab_panel";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindMobileAppearance } from "@/core/app/mobile_favorites/mobile_appearance_binder";
import { composeMobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel_composer";
import { createAppStorage } from "@/core/app/storage/app_storage";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

export interface MobileFavoritesAppConfiguration extends FavoritesServiceConfiguration {
  readonly favoritesOwnerId: string;
  readonly colorScheme: ColorScheme;
}

export interface MobileFavoritesAppDependencies extends Omit<FavoritesServiceDependencies, "favoritesPaginationPreferences" | "postLibrary" | "remotePages"> {
  localPosts: LocalPosts;
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remotePosts: RemotePosts;
  remoteMedia: RemoteMedia;
  remotePages: Pick<RemotePages, "postExists" | "postUrl">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "lockZoom" | "pinDocument">;
  storedValueStorage: StoredValueStorage;
  hostPage: HostPage;
  onFavoritesRestored: () => void;
}

export function composeMobileFavoritesApp(configuration: MobileFavoritesAppConfiguration, dependencies: MobileFavoritesAppDependencies): MountableApp {
  const { favoritesOwnerId, colorScheme } = configuration;
  const { localFavorites, localPosts, localTagCategories, storedValueStorage } = dependencies;
  const { remoteFavorites, remotePosts, remoteMedia, remotePages, remoteTagDictionary } = dependencies;
  const { scheduler, randomSource, hostPage, sizeObserver, viewport, visibilityObserver } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, colorScheme, hostPage);
  const { favorites: favoritesPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["favorites"]);
  const { favorites: favoritesState } = createStoredTree(APP_STORAGE_SCHEMA.state, appStorage.state, ["favorites"]);
  const ownerState = favoritesState.get(favoritesOwnerId);
  const scrapedTagRepairer = new ScrapedTagRepairer();
  const postLibrary = new PostLibrary({ localPosts, localTagCategories, remotePosts, remoteMedia, scrapedTagRepairer, scheduler });
  const favoritesService = createFavoritesService({
    userOwnsFavorites: configuration.userOwnsFavorites, userLoggedIn: configuration.userLoggedIn, blacklistedTags: configuration.blacklistedTags
  }, {
    localFavorites, remoteFavorites, remotePages, scheduler, postLibrary, randomSource, favoritesPaginationPreferences: favoritesPreferences.pagination
  });
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: ownerState.workspace, randomSource,
    createSession: (favoritesSearchOptions): FavoritesSession => favoritesService.createSession({ favoritesSearchOptions })
  });
  const imageLoaderService = new ImageLoaderService(DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION, {
    remoteMedia, scheduler, tileQuality: favoritesPreferences.grid.tileQuality, paused: new Signal(false)
  });
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, MOBILE_FAVORITES_APP_CSS, MOBILE_FAVORITES_SEARCH_PANEL_CSS, FAVORITES_RESULT_COUNT_CSS]
      }, container.ownerDocument);

      viewport.lockZoom();
      viewport.pinDocument();
      hostPage.setHeaderVisible(false);
      appRoot.mount(container);
      appRoot.element.append(render(container.ownerDocument, () => h(MobileFavoritesApp, {
        searchPanels: h(TabPanel<FavoritesTab>, {
          tabManager: favoritesWorkspace.tabManager,
          renderPanel: ({ value: favoritesTab }) => composeMobileFavoritesSearchPanel(favoritesTab, {
            favoritesService, favoritesPreferences, visibilityObserver, sizeObserver, imageLoaderService, remotePages
          })
        }),
        topEndChild: h(FloatingPill, {}, h(FavoritesResultCount, {
          favoritesLoadState: favoritesService.loadState,
          resultCount: computed(() => favoritesWorkspace.matchedFavorites.value.length)
        }))
      })).result);
      bindMobileAppearance(appRoot.element, { sharedPreferences, hostPage });
      remoteTagDictionary.fetch().then(tagDictionary => scrapedTagRepairer.prime(new Set(tagDictionary.keys())), console.error);
      favoritesService.restored.wait().then(dependencies.onFavoritesRestored, console.error);
      favoritesService.load().catch(console.error).finally(() => scrapedTagRepairer.dispose());
    }
  };
}
