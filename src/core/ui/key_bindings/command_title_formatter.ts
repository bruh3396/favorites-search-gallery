import { formatCommandShortcut } from "@/core/ui/key_bindings/command_shortcut_formatter";

export function formatCommandTitle(label: string, keys: readonly string[]): string {
  const commandShortcut = formatCommandShortcut(keys);
  return commandShortcut === undefined ? label : `${label} (${commandShortcut})`;
}
