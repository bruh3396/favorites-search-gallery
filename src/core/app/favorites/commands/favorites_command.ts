import { CommandDefinition } from "@/core/ui/key_bindings/command_definition";

export const FAVORITES_COMMAND_DEFINITIONS = {
  focusSearch: { label: "Focus Search Bar" },
  toggleSearchOptions: { label: "Toggle Search Options" },
  cycleSort: { label: "Cycle Sort", reversible: true },
  toggleSortAscending: { label: "Toggle Ascending" },
  shuffle: { label: "Shuffle" },
  cycleRating: { label: "Cycle Rating", reversible: true },
  toggleBlacklist: { label: "Toggle Blacklist" },
  toggleInvert: { label: "Toggle Invert" },
  cycleStatus: { label: "Cycle Status", reversible: true },
  goToNextPage: { label: "Go to Next Page", repeatable: true },
  goToPreviousPage: { label: "Go to Previous Page", repeatable: true },
  openNewTab: { label: "Open New Tab" },
  closeTab: { label: "Close Tab" },
  goToNextTab: { label: "Go to Next Tab", repeatable: true },
  goToPreviousTab: { label: "Go to Previous Tab", repeatable: true },
  toggleTabs: { label: "Toggle Tabs" },
  increaseTileSize: { label: "Increase Tile Size", repeatable: true },
  decreaseTileSize: { label: "Decrease Tile Size", repeatable: true },
  cycleLayout: { label: "Cycle Layout", reversible: true },
  cycleThumbnailQuality: { label: "Cycle Tile Quality", reversible: true },
  cycleTileHeartVisibility: { label: "Cycle Tile Hearts", reversible: true },
  toggleZen: { label: "Toggle Zen" },
  exitZen: { label: "Exit Zen" },
  toggleSettings: { label: "Toggle Settings" },
  toggleSnippets: { label: "Toggle Snippets" },
  toggleKeyboardShortcuts: { label: "Toggle Keyboard Shortcuts" },
  cycleTheme: { label: "Cycle Theme", reversible: true },
  toggleColorScheme: { label: "Toggle Color Scheme" },
  toggleGlass: { label: "Toggle Glass" },
  toggleHeader: { label: "Toggle Header" },
  toggleEnhancedPostsPage: { label: "Toggle Enhanced Posts Page" },
  openGallery: { label: "Open Gallery" },
  cycleGalleryMode: { label: "Cycle Gallery Mode", reversible: true }
} as const satisfies Readonly<Record<string, CommandDefinition>>;

export type FavoritesCommand = keyof typeof FAVORITES_COMMAND_DEFINITIONS;
