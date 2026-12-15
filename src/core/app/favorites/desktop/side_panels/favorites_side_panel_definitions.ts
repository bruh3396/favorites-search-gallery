export const FAVORITES_SIDE_PANEL_DEFINITIONS = {
  settings: { label: "Settings", icon: "settings", command: "toggleSettings" },
  snippets: { label: "Snippets", icon: "bookmark", command: "toggleSnippets" },
  keyBindings: { label: "Keyboard Shortcuts", icon: "keyboard", command: "toggleKeyboardShortcuts" },
  bulkDownload: { label: "Download", icon: "download", command: "toggleBulkDownload" },
  queryExpansion: { label: "Expand Search", icon: "tag", command: "toggleQueryExpansion" }
} as const;
