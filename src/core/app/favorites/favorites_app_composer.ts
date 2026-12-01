import { DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION, ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { FAVORITES_COMMAND_DEFINITIONS, FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { FAVORITES_TOOL_DEFINITIONS, FavoritesTool } from "@/core/app/favorites/favorites_tool";
import { FavoritesCommandHandlersConfiguration, createFavoritesCommandHandlers } from "@/core/app/favorites/commands/favorites_command_handlers";
import { FavoritesServiceConfiguration, FavoritesServiceDependencies, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import APP_CSS from "@/core/app/favorites/favorites_app.css?inline";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppRoot } from "@/core/ui/app_root/app_root";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { Confirmer } from "@/core/boundary/ports/confirmer/confirmer";
import { DEFAULT_APP_FONT } from "@/core/ui/fonts/default_app_font";
import { DEFAULT_FAVORITES_KEY_BINDINGS } from "@/core/app/favorites/commands/default_favorites_key_bindings";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/commands/default_lightbox_key_bindings";
import FAVORITES_SEARCH_OPTIONS_ROW_CSS from "@/core/app/favorites/search_options/favorites_search_options_row.css?inline";
import FAVORITE_LIGHTBOX_ID_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_id.css?inline";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteSizeRecorder } from "@/core/app/favorites/search_panel/favorite_size_recorder";
import { FavoritesApp } from "@/core/app/favorites/favorites_app";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import LIGHTBOX_CSS from "@/core/features/lightbox/styles.css?inline";
import LIGHTBOX_TAGS_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_tags.css?inline";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { LocalPosts } from "@/core/boundary/ports/local_posts/local_posts";
import { LocalSnippets } from "@/core/boundary/ports/local_snippets/local_snippets";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { MountableApp } from "@/core/app/mountable_app";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import SEARCH_PANEL_CSS from "@/core/app/favorites/search_panel/favorites_search_panel.css?inline";
import SNIPPETS_CSS from "@/core/features/snippets/styles.css?inline";
import { ScrapedTagRepairer } from "@/core/features/favorites/load/scraped_tag_repairer";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { SnippetsPane } from "@/core/features/snippets/snippets_pane";
import { StatusText } from "@/core/ui/components/status_text/status_text";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import TAG_SUGGESTER_CSS from "@/core/features/autocomplete/tag_suggester.css?inline";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TabStrip } from "@/core/ui/components/tabs/tab_strip";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { Theme } from "@/core/ui/theme/theme";
import { Toast } from "@/core/ui/components/toast/toast";
import { ToastNotice } from "@/core/ui/components/toast/toast_notice";
import UI_CSS from "@/core/ui/styles.css?inline";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { announceFavoritesCommandResults } from "@/core/app/favorites/commands/favorites_command_result_announcer";
import { applyKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { bindHostAppearance } from "@/core/app/host_appearance_binder";
import { composeFavoritesActivityBar } from "@/core/app/favorites/activity_bar/favorites_activity_bar_composer";
import { composeFavoritesKeyBindings } from "@/core/app/favorites/key_bindings/favorites_key_bindings_composer";
import { composeFavoritesSearchPanel } from "@/core/app/favorites/search_panel/favorites_search_panel_composer";
import { composeFavoritesSettings } from "@/core/app/favorites/settings/favorites_settings_composer";
import { createAppStorage } from "@/core/app/storage/app_storage";
import { createFavoritesLightbox } from "@/core/app/favorites/lightbox/favorites_lightbox";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { fillWindow } from "@/core/ui/app_root/window_filler";
import { listenForKeyBindings } from "@/core/ui/key_bindings/key_bindings_listener";
import { resetStoredTree } from "@/core/utils/storage/stored_tree_resetter";

export interface FavoritesAppConfiguration extends FavoritesServiceConfiguration {
  readonly favoritesOwnerId: string;
  readonly colorScheme: ColorScheme;
  readonly scriptVersion: string;
}

export interface FavoritesAppDependencies extends Omit<FavoritesServiceDependencies, "favoritesPaginationPreferences" | "postLibrary"> {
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
  const appPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, appStorage.preferences, ["favorites", "postList"]);
  const { favorites: favoritesPreferences, postList: postListPreferences } = appPreferences;
  const appState = createStoredTree(
    APP_STORAGE_SCHEMA.state, appStorage.state,
    ["favorites", "favoritesSearchHistory", "favoritesTabStripVisible", "favoritesSearchOptionsVisible"]
  );
  const { favorites: favoritesState, favoritesSearchHistory, favoritesTabStripVisible, favoritesSearchOptionsVisible } = appState;
  const ownerState = favoritesState.get(favoritesOwnerId);
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: favoritesSearchHistory });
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
  const favoriteSizeRecorder = new FavoriteSizeRecorder({ measuredCount: 50, recordDelay: 500 }, {
    sizes: ownerState.sizes, scheduler,
    results: computed(() => favoritesWorkspace.activeTab.value.session.matchedFavorites.value)
  });
  const snippetLibrary = new SnippetLibrary({ localSnippets, scheduler });
  const tagCategoryResolver = new TagCategoryResolver({ localTagCategories });
  const postActions = new PostActions({ remoteMedia, remotePages, navigator, fileSaver });
  const lightboxKeyBindings = computed(() => applyKeyBindingOverrides(DEFAULT_LIGHTBOX_KEY_BINDINGS, sharedPreferences.lightboxKeyBindingOverrides.value));
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const copyText = (text: string, message: string): void => {
    clipboard.write(text).then(() => {
      toastNotice.value = { message };
    }, console.error);
  };
  const lightbox = createFavoritesLightbox({
    scheduler, sizeObserver, viewport, remoteMedia, actions: postActions, preferences: favoritesPreferences.lightbox, lightboxKeyBindings,
    tagCategoryResolver, favoritesService, favoritesWorkspace,
    search: (query, favorite): void => {
      favoritesWorkspace.searchInScratchTab(query);
      openLightbox(favoritesWorkspace.activeTab.peek().session, favorite);
    },
    exitToSearch: (query): void => {
      favoritesWorkspace.searchInScratchTab(query);
      lightbox.close();
    },
    copyTag: tag => copyText(tag, `Copied ${tag}`),
    copyPostId: postId => copyText(postId, `Copied ID ${postId}`),
    openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
    openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag)),
    findInAll: (): void => {
      favoritesWorkspace.searchInMatchingTab(DEFAULT_FAVORITES_SEARCH_OPTIONS.query);
      lightbox.close();
    }
  });
  const openLightbox = (favoritesSession: FavoritesSession, favorite: Favorite): boolean => lightbox.open(
    new ListSequence({ wraps: !favoritesPreferences.pagination.infiniteScroll.peek() }, favoritesSession.matchedFavorites),
    favorite
  );

  lightbox.closed.on(() => favoritesWorkspace.releaseScratchTab());
  const imageLoaderService = new ImageLoaderService(DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION, {
    remoteMedia, scheduler, tileQuality: favoritesPreferences.grid.tileQuality, paused: lightbox.isPresent
  });
  const { tabManager } = favoritesWorkspace;
  const zenEnabled = new Signal(false);
  const keyBindings = computed(() => applyKeyBindingOverrides(DEFAULT_FAVORITES_KEY_BINDINGS, favoritesPreferences.keyBindingOverrides.value));
  const previewedTheme = new Signal<Theme | null>(null);
  const resetSettings = (): void => {
    if (confirmer.confirm("Reset settings to their defaults?")) {
      resetStoredTree({ sharedPreferences, favoritesPreferences, postListPreferences }, [
        sharedPreferences.colorScheme, sharedPreferences.lightboxKeyBindingOverrides,
        favoritesPreferences.activeTool, favoritesPreferences.keyBindingOverrides
      ]);
    }
  };
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences, sharedPreferences, scheduler,
    onThemePreview: (theme): void => {
      previewedTheme.value = theme;
    }
  });
  const renderViewByTool: Record<FavoritesTool, () => HTMLElement> = {
    settings: () => composeFavoritesSettings({ favoritesSettingDescriptors, resetSettings }),
    keyBindings: () => composeFavoritesKeyBindings({
      keyBindings, keyBindingOverrides: favoritesPreferences.keyBindingOverrides,
      lightboxKeyBindings, lightboxKeyBindingOverrides: sharedPreferences.lightboxKeyBindingOverrides, confirmer
    }),
    snippets: () => h(SnippetsPane, {
      title: FAVORITES_TOOL_DEFINITIONS.snippets.label, snippets: snippetLibrary.snippets,
      isNameTaken: (name, previousName) => snippetLibrary.isNameTaken(name, previousName),
      save: (draftSnippet, previousName): void => {
        void snippetLibrary.save(draftSnippet, previousName);
      },
      remove: (name): void => {
        void snippetLibrary.remove(name);
      },
      open: (snippet): void => {
        void snippetLibrary.recordUse(snippet.name);
        favoritesWorkspace.searchInNewTab(snippet.query);
      }
    })
  };
  return {
    mount: (container): void => {
      const appRoot = new AppRoot({
        colorScheme: sharedPreferences.colorScheme.peek(), themeDefinition: THEME_DEFINITIONS[sharedPreferences.theme.peek()], appFont: DEFAULT_APP_FONT,
        styles: [
          UI_CSS, APP_CSS, SEARCH_PANEL_CSS, FAVORITES_SEARCH_OPTIONS_ROW_CSS, SNIPPETS_CSS,
          LIGHTBOX_CSS, FAVORITE_LIGHTBOX_ID_CSS, LIGHTBOX_TAGS_CSS, TAG_SUGGESTER_CSS
        ]
      }, container.ownerDocument);

      appRoot.mount(container);
      appRoot.element.append(...render(container.ownerDocument, () => h(FavoritesApp, {
        favoritesService, favoritesWorkspace, lightboxView: lightbox.createView(), zenEnabled,
        zenExitKeys: computed(() => [...keyBindings.value.toggleZen, ...keyBindings.value.exitZen]),
        nativeHeaderVisible: computed(() => hostPage.hasHeader && favoritesPreferences.nativeHeaderVisible.value),
        activityBar: composeFavoritesActivityBar({ scriptVersion }, {
          favoritesPreferences, favoritesTabStripVisible, tabManager, keyBindings, renderViewByTool, navigator,
          enterZen: (): void => {
            zenEnabled.value = true;
          }
        }),
        tabsHeaderChild: h("div", { hidden: computed(() => !favoritesTabStripVisible.value) }, h(TabStrip, {
          tabs: computed(() => tabManager.tabs.value.map(tab => ({ id: tab.id, label: tab.value.title, closable: tab.closable }))),
          activeTabId: tabManager.activeTabId, trailingChild: h(StatusText, { text: favoritesService.loadStatus }),
          onActivate: tabId => tabManager.activate(tabId), onDuplicate: tabId => favoritesWorkspace.duplicateTab(tabId),
          onClose: tabIds => favoritesWorkspace.closeTabs(tabIds), onMove: (tabId, index) => tabManager.move(tabId, index),
          onAdd: () => favoritesWorkspace.openBlankTab()
        })),
        renderPanel: favoritesTab => composeFavoritesSearchPanel(favoritesTab, { userOwnsFavorites: configuration.userOwnsFavorites }, {
          favoritesService, favoritesPreferences, favoritesSearchOptionsVisible, keyBindings, searchHistory, favoriteSizeRecorder,
          visibilityObserver, sizeObserver, imageLoaderService, remotePages, navigator, postActions, snippetLibrary, tagCategoryResolver,
          openLightbox: favorite => openLightbox(favoritesTab.session, favorite)
        })
      })).result, render(container.ownerDocument, () => h(Toast, { toastNotice, scheduler, shownDuration: 3_000 })).result);
      const windowFill = fillWindow(appRoot.element, sizeObserver);

      bindHostAppearance(appRoot.element, { sharedPreferences, hostPage, previewedTheme });
      const createAnnouncedHandlers = (cycleStep: FavoritesCommandHandlersConfiguration["cycleStep"]): CommandHandlers<FavoritesCommand> => {
        const handlers = createFavoritesCommandHandlers({ userOwnsFavorites: configuration.userOwnsFavorites, cycleStep }, {
          favoritesWorkspace, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible, zenEnabled, openLightbox
        });
        return announceFavoritesCommandResults(handlers, favoritesSettingDescriptors, (message): void => {
          toastNotice.value = { message };
        });
      };

      listenForKeyBindings({ keyBindings, commandDefinitionByCommand: FAVORITES_COMMAND_DEFINITIONS }, {
        target: container.ownerDocument, handlers: createAnnouncedHandlers(1), reversedHandlers: createAnnouncedHandlers(-1)
      });
      effect(() => {
        hostPage.setHeaderVisible(favoritesPreferences.nativeHeaderVisible.value);
        windowFill.refit();
      });
      remoteTagDictionary.fetch().then(tagDictionary => {
        scrapedTagRepairer.prime(new Set(tagDictionary.keys()));
        tagCategoryResolver.prime(tagDictionary);
      }, console.error);
      favoritesService.load().catch(console.error).finally(() => scrapedTagRepairer.dispose());
      snippetLibrary.load().catch(console.error);
    }
  };
}
