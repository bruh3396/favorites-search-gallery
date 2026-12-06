import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";

export const FAVORITES_COMMAND_SECTIONS = [
  {
    title: "Search",
    favoritesCommands: [
      "focusSearch", "toggleSearchOptions", "cycleSort", "toggleSortAscending", "shuffle",
      "cycleRating", "toggleBlacklist", "toggleInvert", "cycleStatus"
    ]
  },
  {
    title: "Navigation",
    favoritesCommands: [
      "goToNextPage", "goToPreviousPage", "scrollToTop", "scrollToBottom",
      "openNewTab", "closeTab", "goToNextTab", "goToPreviousTab", "toggleTabs",
      "toggleInfiniteScroll", "increasePageSize", "decreasePageSize"
    ]
  },
  {
    title: "View",
    favoritesCommands: [
      "increaseTileSize", "decreaseTileSize", "cycleLayout", "cycleThumbnailQuality", "cycleTileHeartVisibility", "openGallery", "cycleGalleryMode",
      "toggleZen", "exitZen", "toggleSettings", "toggleSnippets", "toggleKeyboardShortcuts",
      "cycleTheme", "toggleColorScheme", "toggleGlass", "toggleHeader", "toggleEnhancedPostsPage"
    ]
  }
] as const satisfies readonly { title: string; favoritesCommands: readonly FavoritesCommand[] }[];
