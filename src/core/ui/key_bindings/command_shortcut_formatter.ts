import { formatKeyLabel } from "@/core/ui/key_bindings/key_label_formatter";

export function formatCommandShortcut(keys: readonly string[]): string | undefined {
  return keys.length === 0 ? undefined : formatKeyLabel(keys[0]);
}
