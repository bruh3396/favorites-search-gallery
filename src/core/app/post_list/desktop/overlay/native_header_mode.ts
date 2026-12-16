export const NATIVE_HEADER_MODES = ["shown", "hidden", "sticky"] as const;

export type NativeHeaderMode = (typeof NATIVE_HEADER_MODES)[number];

export const NATIVE_HEADER_MODE_DEFINITIONS: Readonly<Record<NativeHeaderMode, { readonly label: string }>> = {
  shown: { label: "Shown" },
  hidden: { label: "Hidden" },
  sticky: { label: "Sticky" }
};
