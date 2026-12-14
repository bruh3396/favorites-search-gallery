export const LIGHTBOX_MODES = ["off", "simple", "full"] as const;

export type LightboxMode = (typeof LIGHTBOX_MODES)[number];

export const LIGHTBOX_MODE_DEFINITIONS: Readonly<Record<LightboxMode, { readonly label: string }>> = {
  off: { label: "Off" },
  simple: { label: "Simple" },
  full: { label: "Full" }
};
