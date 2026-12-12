export const NATIVE_HEADER_MODES = ["shown", "hidden", "sticky"] as const;

export type NativeHeaderMode = (typeof NATIVE_HEADER_MODES)[number];
