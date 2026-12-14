import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Reactive, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";

export const TileButtonClass = {
  root: "fsg-TileButton",
  icon: "fsg-TileButton-icon",
  label: "fsg-TileButton-label",
  value: "fsg-TileButton-value"
} as const;

export interface TileButtonProps {
  icon: Reactive<Icon>;
  label: string;
  value: Readable<string>;
  lit: Readable<boolean>;
  onClick: () => void;
}

export function TileButton({ icon, label, value, lit, onClick }: TileButtonProps): HTMLElement {
  return (
    <button
      className={TileButtonClass.root}
      type="button"
      aria-label={computed(() => `${label}: ${value.value}`)}
      data-lit={computed(() => (lit.value ? "" : null))}
      onClick={onClick}
    >
      {createIcon(icon, TileButtonClass.icon)}
      <span className={TileButtonClass.label}>{label}</span>
      <span className={TileButtonClass.value}>{value}</span>
    </button>
  );
}
