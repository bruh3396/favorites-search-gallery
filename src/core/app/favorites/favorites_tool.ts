export const FAVORITES_TOOL_DEFINITIONS = {
  settings: { label: "Settings", icon: "settings", command: "toggleSettings" },
  snippets: { label: "Snippets", icon: "bookmark", command: "toggleSnippets" },
  keyBindings: { label: "Keyboard Shortcuts", icon: "keyboard", command: "toggleKeyboardShortcuts" },
  bulkDownload: { label: "Download", icon: "download", command: "toggleBulkDownload" },
  queryExpansion: { label: "Expand Search", icon: "tag", command: "toggleQueryExpansion" }
} as const;

export type FavoritesTool = keyof typeof FAVORITES_TOOL_DEFINITIONS;
