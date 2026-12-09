export const LIGHTBOX_MODE_DEFINITIONS = {
  off: { label: "Off" },
  simple: { label: "Simple" },
  full: { label: "Full" }
} as const;

export type LightboxMode = keyof typeof LIGHTBOX_MODE_DEFINITIONS;

export const LIGHTBOX_MODES = Object.keys(LIGHTBOX_MODE_DEFINITIONS) as readonly LightboxMode[];
