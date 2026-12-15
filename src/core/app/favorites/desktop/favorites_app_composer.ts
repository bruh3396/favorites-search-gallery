import { AssociatedTermRanker, DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION } from "@/core/features/query_expansion/associated_term_ranker";
import { DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, FavoriteAspectRatioRecorder } from "@/core/features/favorites/favorite_aspect_ratio_recorder";
import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { FAVORITES_COMMAND_DEFINITIONS, FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesCommandHandlersConfiguration, createFavoritesCommandHandlers } from "@/core/app/favorites/desktop/commands/favorites_command_handlers";
import { FavoritesSearchPanelDependencies, composeFavoritesSearchPanel } from "@/core/app/favorites/desktop/search_panel/favorites_search_panel_composer";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSnippetsDependencies, composeFavoritesSnippets } from "@/core/app/favorites/desktop/side_panels/snippets/favorites_snippets_composer";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { THEME_DEFINITIONS, Theme } from "@/core/ui/theme/theme";
import { h, render } from "@/core/ui/h/h";
import AUTOCOMPLETE_CSS from "@/core/features/autocomplete/styles.css?inline";
import { AppRoot } from "@/core/ui/app_root/app_root";
import BULK_DOWNLOAD_CSS from "@/core/features/bulk_download/styles.css?inline";
import { BulkDownloadProgress } from "@/core/features/bulk_download/tracker/bulk_download_progress";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { Confirmer } from "@/core/boundary/ports/confirmer/confirmer";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { DEFAULT_FAVORITES_KEY_BINDINGS } from "@/core/app/favorites/desktop/commands/default_favorites_key_bindings";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/desktop/commands/default_lightbox_key_bindings";
import DESKTOP_CSS from "@/core/ui/components/desktop/styles.css?inline";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import FAVORITES_CSS from "@/core/app/favorites/desktop/styles.css?inline";
import { FAVORITES_STORAGE_SCHEMA } from "@/core/app/favorites/favorites_storage_schema";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesApp } from "@/core/app/favorites/desktop/favorites_app";
import { FavoritesSidePanelId } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_id";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import LIGHTBOX_CSS from "@/core/features/lightbox/desktop/styles.css?inline";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalSnippets } from "@/core/boundary/ports/local_snippets/local_snippets";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MountableApp } from "@/core/app/shared/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import QUERY_EXPANSION_CSS from "@/core/features/query_expansion/styles.css?inline";
import { QueryExpansion } from "@/core/features/query_expansion/query_expansion";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { SAMPLE_SNIPPETS } from "@/core/app/shared/sample_snippets";
import SHARED_CSS from "@/core/app/shared/styles.css?inline";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { SILENT_THUMBNAIL_EVENTS } from "@/core/boundary/ports/thumbnail_events/silent_thumbnail_events";
import SNIPPETS_CSS from "@/core/features/snippets/styles.css?inline";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { Toast } from "@/core/ui/components/desktop/toast/toast";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { announceFavoritesCommandResults } from "@/core/app/favorites/desktop/commands/favorites_command_result_announcer";
import { applyKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { bindHostAppearance } from "@/core/app/shared/host_appearance_binder";
import { composeFavoritesActivityBar } from "@/core/app/favorites/desktop/side_panels/favorites_activity_bar_composer";
import { composeFavoritesBulkDownload } from "@/core/app/favorites/desktop/side_panels/bulk_download/favorites_bulk_download_composer";
import { composeFavoritesKeyBindings } from "@/core/app/favorites/desktop/side_panels/key_bindings/favorites_key_bindings_composer";
import { composeFavoritesLightbox } from "@/core/app/favorites/desktop/lightbox/favorites_lightbox_composer";
import { composeFavoritesQueryExpansion } from "@/core/app/favorites/desktop/side_panels/query_expansion/favorites_query_expansion_composer";
import { composeFavoritesSettings } from "@/core/app/favorites/desktop/side_panels/settings/favorites_settings_composer";
import { composeFavoritesSplitViewPane } from "@/core/app/favorites/desktop/tabs/favorites_split_view_pane_composer";
import { composeFavoritesTabStrip } from "@/core/app/favorites/desktop/tabs/favorites_tab_strip_composer";
import { composeFavoritesWelcome } from "@/core/app/favorites/desktop/welcome/favorites_welcome_composer";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createBulkDownloadService } from "@/core/features/bulk_download/bulk_download_service";
import { createCompletedFlag } from "@/core/app/shared/storage/completed_flag";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_descriptors";
import { createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { fillWindow } from "@/core/ui/app_root/window_filler";
import { listenForKeyBindings } from "@/core/ui/key_bindings/key_bindings_listener";
import { resetStoredTree } from "@/core/utils/storage/stored_tree_resetter";

export interface FavoritesAppConfiguration extends FavoritesServiceConfiguration {
  readonly favoritesOwnerId: string;
  readonly colorScheme: ColorScheme;
  readonly scriptVersion: string;
}

export interface FavoritesAppDependencies extends Omit<
  FavoritesServiceDependencies, "postLibrary" | "tagCategoryLookup" | "tagCategoriesLoaded" | "tagCategoriesSaved" | "newFavoritePostIds"
> {
  localPosts: LocalPosts;
  localSnippets: LocalSnippets;
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remotePosts: RemotePosts;
  remoteMedia: RemoteMedia;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  viewport: Viewport;
  remotePages: RemotePages;
  storedValueStorage: StoredValueStorage;
  navigator: Navigator;
  fileSaver: FileSaver;
  clipboard: Clipboard;
  hostPage: HostPage;
  confirmer: Confirmer;
}

export function composeFavoritesApp(configuration: FavoritesAppConfiguration, dependencies: FavoritesAppDependencies): MountableApp {
  const { favoritesOwnerId, colorScheme, scriptVersion } = configuration;
  const { localFavorites, localPosts, localSnippets, localTagCategories, storedValueStorage } = dependencies;
  const { remoteFavorites, remotePosts, remoteMedia, remotePages, remoteTagDictionary } = dependencies;
  const { scheduler, randomSource, hostPage, navigator, fileSaver, sizeObserver, viewport, visibilityObserver, clipboard, confirmer } = dependencies;
  const appStorage = createAppStorage(storedValueStorage);
  const sharedPreferences = createSharedPreferences(appStorage.preferences, colorScheme, hostPage);
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["favorites"]);
  const { favorites: favoritesState, favoritesSearchHistory } = createStoredTree(
    FAVORITES_STORAGE_SCHEMA.state,
    appStorage.state,
    ["favorites", "favoritesSearchHistory"]
  );
  const { favoritesTabStripVisible, favoritesSearchOptionsVisible } = createStoredTree(
    FAVORITES_APP_STORAGE_SCHEMA.state,
    appStorage.state,
    ["favoritesTabStripVisible", "favoritesSearchOptionsVisible"]
  );
  const { newFavorites, completedOneTimeActions } = createStoredTree(
    SHARED_STORAGE_SCHEMA.state,
    appStorage.state,
    ["newFavorites", "completedOneTimeActions"]
  );
  const ownerState = favoritesState.get(favoritesOwnerId);
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: favoritesSearchHistory });
  const tagCategoryLibrary = new TagCategoryLibrary({ localTagCategories, remoteTagDictionary });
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
  const bulkDownloadPreferences = favoritesPreferences.bulkDownload;
  const bulkDownloadService = createBulkDownloadService({
    remoteMedia, scheduler, randomSource, fileSaver, tagCategoryLookup: tagCategoryLibrary.get,
    zipCapacityFiles: bulkDownloadPreferences.zipCapacityFiles, bulkDownloadFilenameCategories: bulkDownloadPreferences.filenameCategories
  });
  const bulkDownloader = new BulkDownloader({ createBulkDownload: bulkDownloadService.createBulkDownload });
  const favoriteAspectRatioRecorder = new FavoriteAspectRatioRecorder(DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION, {
    aspectRatios: ownerState.aspectRatios, scheduler,
    results: favoritesWorkspace.matchedFavorites
  });
  const snippetLibrary = new SnippetLibrary({ sampleSnippets: SAMPLE_SNIPPETS }, {
    localSnippets, scheduler, sampleSnippetsSeeded: createCompletedFlag(completedOneTimeActions, "sampleSnippets")
  });
  const queryExpansion = new QueryExpansion<Favorite>({
    matchDocs: (query): readonly Favorite[] => {
      const activeFavoritesSearch = favoritesWorkspace.activeFavoritesSearch.value;
      return activeFavoritesSearch.matchFavorites({ ...activeFavoritesSearch.options.value, query, isInverted: false });
    },
    associatedTermRanker: new AssociatedTermRanker<Favorite>(DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, {
      getTerms: (favorite): Iterable<string> => favorite.tags,
      countDocsWithTerm: (tag): number => favoritesService.countFavoritesWithTag(tag)
    }),
    tagCategoryLookup: tagCategoryLibrary.get,
    docCount: favoritesService.favoriteCount
  });
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const announce = (message: string): void => {
    toastNotice.value = { message };
  };
  const postActions = new PostActions({ remoteMedia, remotePages, navigator, fileSaver, clipboard, announce });
  const mediaResolver = new MediaResolver(media => remoteMedia.resolveMedia(media));
  const lightboxKeyBindings = computed(() => applyKeyBindingOverrides(DEFAULT_LIGHTBOX_KEY_BINDINGS, sharedPreferences.lightboxKeyBindingOverrides.value));
  const copyText = (text: string, message: string): void => {
    clipboard.write(text).then(() => announce(message), console.error);
  };
  const favoritesLightbox = composeFavoritesLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions: postActions, lightboxKeyBindings, favoritesPreferences, favoritesWorkspace,
    favoritesService, tagCategoryLibrary, navigator, remotePages, announce, copyText
  });
  const pinnedPostIds = computed((): ReadonlySet<string> => {
    const currentFavorite = favoritesLightbox.lightbox.currentItem.value;
    return new Set(currentFavorite === undefined ? [] : [currentFavorite.id]);
  });
  const paused = favoritesLightbox.lightbox.isPresent;
  const thumbnailLoader = new ThumbnailLoader(DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, {
    remoteMedia, viewport, paused, thumbnailEvents: SILENT_THUMBNAIL_EVENTS
  });

  const welcomeSeen = createCompletedFlag(completedOneTimeActions, "welcome");
  const welcomeOpen = new Signal(false);
  const zenEnabled = new Signal(false);
  const keyBindings = computed(() => applyKeyBindingOverrides(DEFAULT_FAVORITES_KEY_BINDINGS, favoritesPreferences.keyBindingOverrides.value));
  const previewedTheme = new Signal<Theme | null>(null);
  const focusedFavoritesGridPreferences = createFocusedFavoritesGridPreferences({ favoritesWorkspace, favoritesPreferences });
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences, focusedFavoritesGridPreferences, sharedPreferences,
    onThemePreview: (theme): void => {
      previewedTheme.value = theme;
    }
  });
  let initialDraftSnippet: FavoritesSnippetsDependencies["initialDraftSnippet"];
  const takeInitialDraftSnippet = (): FavoritesSnippetsDependencies["initialDraftSnippet"] => {
    const takenInitialDraftSnippet = initialDraftSnippet;

    initialDraftSnippet = undefined;
    return takenInitialDraftSnippet;
  };
  const renderViewBySidePanel: Record<FavoritesSidePanelId, () => HTMLElement> = {
    settings: () => composeFavoritesSettings({
      favoritesSettingDescriptors, splitViewTabActive: favoritesWorkspace.splitViewTabActive, confirmer,
      resetSettings: () => {
        resetStoredTree({ sharedPreferences, favoritesPreferences }, [
          sharedPreferences.colorScheme, sharedPreferences.lightboxKeyBindingOverrides,
          favoritesPreferences.activeSidePanel, favoritesPreferences.keyBindingOverrides
        ]);
        appStorage.retainPreferences({ ...SHARED_STORAGE_SCHEMA.preferences, ...FAVORITES_APP_STORAGE_SCHEMA.preferences });
      }
    }),
    keyBindings: () => composeFavoritesKeyBindings({
      keyBindings, keyBindingOverrides: favoritesPreferences.keyBindingOverrides,
      lightboxKeyBindings, lightboxKeyBindingOverrides: sharedPreferences.lightboxKeyBindingOverrides, confirmer
    }),
    snippets: () => composeFavoritesSnippets({
      snippetLibrary, favoritesService, tagCategoryLibrary, navigator, favoritesWorkspace, confirmer, initialDraftSnippet: takeInitialDraftSnippet()
    }),
    queryExpansion: () => composeFavoritesQueryExpansion({
      queryExpansion, favoritesService, tagCategoryLibrary, navigator, remoteMedia, favoritesWorkspace, copyText,
      openDraftSnippet: (query): void => {
        initialDraftSnippet = { name: "", query };
        favoritesPreferences.activeSidePanel.set("snippets");
      }
    }),
    bulkDownload: () => composeFavoritesBulkDownload({
      bulkDownloader, scheduler, favoritesLoaded: favoritesService.loaded, favoritesWorkspace,
      bulkDownloadPreferences, tagCategoryLookup: tagCategoryLibrary.get, viewport
    })
  };
  const progressBySidePanel: Partial<Record<FavoritesSidePanelId, Readable<number | null>>> = {
    bulkDownload: computed(() => {
      const currentBulkDownloaderState = bulkDownloader.state.value;
      return currentBulkDownloaderState.phase === "running" ? new BulkDownloadProgress(currentBulkDownloaderState).percent / 100 : null;
    })
  };
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [UI_CSS, DESKTOP_CSS, SNIPPETS_CSS, BULK_DOWNLOAD_CSS, LIGHTBOX_CSS, AUTOCOMPLETE_CSS, QUERY_EXPANSION_CSS, SHARED_CSS, FAVORITES_CSS]
      }, container.ownerDocument);

      appRoot.mount(container);
      const favoritesSearchPanelConfiguration = { userOwnsFavorites: configuration.userOwnsFavorites };
      const { grid, splitViewGrid } = favoritesPreferences;
      const splitViewFavoritesGridPreferences: FavoritesSearchPanelDependencies["favoritesGridPreferences"] = {
        layout: splitViewGrid.layout,
        columnCount: splitViewGrid.columnCount,
        thumbnailQuality: grid.thumbnailQuality,
        tileHeartVisibility: grid.tileHeartVisibility
      };
      const composePanel = (
        favoritesTab: FavoritesTab,
        favoritesGridPreferences: FavoritesSearchPanelDependencies["favoritesGridPreferences"]
      ): HTMLElement => composeFavoritesSearchPanel(favoritesTab, favoritesSearchPanelConfiguration, {
        favoritesService, favoritesGridPreferences, favoritesSearchOptionsVisible, keyBindings, searchHistory, favoriteAspectRatioRecorder,
        visibilityObserver, sizeObserver, thumbnailLoader, paused, remoteMedia, remotePages, navigator, postActions, snippetLibrary, tagCategoryLibrary,
        mediaResolver, scheduler, pinnedPostIds, copyText,
        openLightbox: favorite => favoritesLightbox.open(favoritesTab.search, favorite),
        openSplitViewTab: (favoritesSearchOptions, favoritesTabView) => favoritesWorkspace.openSplitViewTab(favoritesSearchOptions, favoritesTabView),
        openActiveTab: (favoritesSearchOptions, favoritesTabView) => {
          favoritesWorkspace.openActiveTab(favoritesSearchOptions, favoritesTabView);
        },
        searchInMatchingTab: query => favoritesWorkspace.searchInMatchingTab(query),
        prefetchLightbox: favorite => favoritesLightbox.prefetch(favoritesTab.search, favorite),
        cancelLightboxPrefetch: () => favoritesLightbox.lightbox.cancelPrefetch()
      });
      const renderPanel = (favoritesTab: FavoritesTab): HTMLElement => composePanel(favoritesTab, grid);
      const renderSplitViewPanel = (favoritesTab: FavoritesTab): HTMLElement => composePanel(favoritesTab, splitViewFavoritesGridPreferences);

      appRoot.element.append(...render(container.ownerDocument, () => h(FavoritesApp, {
        favoritesService, favoritesWorkspace, lightboxView: favoritesLightbox.createView(), zenEnabled,
        zenExitKeys: computed(() => [...keyBindings.value.toggleZen, ...keyBindings.value.exitZen]),
        nativeHeaderVisible: computed(() => hostPage.hasHeader && favoritesPreferences.nativeHeaderVisible.value),
        activityBar: composeFavoritesActivityBar({ scriptVersion }, {
          favoritesPreferences, favoritesTabStripVisible, favoritesWorkspace, keyBindings, renderViewBySidePanel, progressBySidePanel, navigator,
          enterZen: (): void => {
            zenEnabled.value = true;
          },
          openWelcome: (): void => {
            welcomeOpen.value = true;
          }
        }),
        tabsHeaderChild: h(
          "div",
          { hidden: computed(() => !favoritesTabStripVisible.value) },
          composeFavoritesTabStrip({ favoritesWorkspace, favoritesService })
        ),
        splitViewTabChild: composeFavoritesSplitViewPane({ favoritesWorkspace, favoritesTabStripVisible, renderPanel: renderSplitViewPanel }),
        renderPanel,
        onTabsFocus: () => favoritesWorkspace.blurSplitViewTab()
      })).result, render(container.ownerDocument, () => h(Toast, { toastNotice, scheduler, shownDuration: 3_000 })).result);
      appRoot.element.append(render(container.ownerDocument, () => composeFavoritesWelcome({ welcomeOpen, welcomeSeen, navigator })).result);
      const windowFill = fillWindow(appRoot.element, sizeObserver);

      bindHostAppearance(appRoot.element, { sharedPreferences, hostPage, previewedTheme });
      const createAnnouncedHandlers = (cycleStep: FavoritesCommandHandlersConfiguration["cycleStep"]): CommandHandlers<FavoritesCommand> => {
        const handlers = createFavoritesCommandHandlers({ userOwnsFavorites: configuration.userOwnsFavorites, cycleStep }, {
          favoritesWorkspace, favoritesPreferences, focusedFavoritesGridPreferences, sharedPreferences, favoritesTabStripVisible,
          favoritesSearchOptionsVisible, zenEnabled, openLightbox: favoritesLightbox.open
        });
        return announceFavoritesCommandResults(handlers, favoritesSettingDescriptors, announce);
      };

      listenForKeyBindings({ keyBindings, commandDefinitionByCommand: FAVORITES_COMMAND_DEFINITIONS }, {
        target: container.ownerDocument, handlers: createAnnouncedHandlers(1), reversedHandlers: createAnnouncedHandlers(-1)
      });
      effect(() => {
        hostPage.setHeaderVisible(favoritesPreferences.nativeHeaderVisible.value);
        windowFill.refit();
      });
      tagCategoryLibrary.fetchRemote().catch(console.error);
      favoritesService.restored.wait().then(() => {
        tagCategoryLibrary.loadStored().catch(console.error);
        snippetLibrary.load().catch(console.error);
      }, console.error);
      favoritesService.loaded.wait().then(() => {
        welcomeOpen.value = !welcomeSeen.value;
      }, console.error);
      favoritesService.load().catch(console.error);
    }
  };
}
