export const FAVORITES_TOOL_DEFINITIONS = {
  settings: { label: "Settings", icon: "settings", command: "toggleSettings" },
  snippets: { label: "Snippets", icon: "bookmark", command: "toggleSnippets" },
  queryExpansion: { label: "Expand Search", icon: "tag", command: "toggleQueryExpansion" },
  bulkDownload: { label: "Download", icon: "download", command: "toggleBulkDownload" },
  keyBindings: { label: "Keyboard Shortcuts", icon: "keyboard", command: "toggleKeyboardShortcuts" }
} as const;

export type FavoritesTool = keyof typeof FAVORITES_TOOL_DEFINITIONS;
