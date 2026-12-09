export const NATIVE_HEADER_MODES = ["shown", "sticky", "hidden"] as const;

export type NativeHeaderMode = (typeof NATIVE_HEADER_MODES)[number];
