import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";

export const FAVORITES_COMMAND_SECTIONS = [
  {
    title: "Search",
    favoritesCommands: [
      "focusSearch", "toggleSearchOptions", "cycleView", "cycleSort", "toggleSortAscending", "shuffle",
      "cycleRating", "toggleBlacklist", "toggleInvert", "cycleStatus"
    ]
  },
  {
    title: "Navigation",
    favoritesCommands: [
      "goToNextPage", "goToPreviousPage",
      "openNewTab", "closeTab", "goToNextTab", "goToPreviousTab", "toggleTabs", "toggleSplitViewTab"
    ]
  },
  {
    title: "View",
    favoritesCommands: [
      "increaseTileSize", "decreaseTileSize", "cycleLayout", "cycleThumbnailQuality", "cycleTileHeartVisibility", "openGallery", "cycleGalleryMode",
      "toggleZen", "exitZen", "toggleSettings", "toggleSnippets", "toggleQueryExpansion", "toggleBulkDownload", "toggleKeyboardShortcuts",
      "cycleTheme", "toggleColorScheme", "toggleGlass", "toggleHeader", "toggleEnhancedPostsPage"
    ]
  }
] as const satisfies readonly { title: string; favoritesCommands: readonly FavoritesCommand[] }[];
