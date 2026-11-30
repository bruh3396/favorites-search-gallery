export const FAVORITES_TOOL_DEFINITIONS = {
  settings: { label: "Settings", icon: "settings" },
  snippets: { label: "Snippets", icon: "bookmark" },
  keyBindings: { label: "Keyboard Shortcuts", icon: "keyboard" }
} as const;

export type FavoritesTool = keyof typeof FAVORITES_TOOL_DEFINITIONS;
