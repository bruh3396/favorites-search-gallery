import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Reactive, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";

export const MobileTileButtonClass = {
  root: "fsg-MobileTileButton",
  icon: "fsg-MobileTileButton-icon",
  label: "fsg-MobileTileButton-label",
  value: "fsg-MobileTileButton-value"
} as const;

export interface MobileTileButtonProps {
  icon: Reactive<Icon>;
  label: string;
  value: Readable<string>;
  lit: Readable<boolean>;
  onClick: () => void;
}

export function MobileTileButton({ icon, label, value, lit, onClick }: MobileTileButtonProps): HTMLElement {
  return (
    <button
      className={MobileTileButtonClass.root}
      type="button"
      aria-label={computed(() => `${label}: ${value.value}`)}
      data-lit={computed(() => (lit.value ? "" : null))}
      onClick={onClick}
    >
      {createIcon(icon, MobileTileButtonClass.icon)}
      <span>
        <span className={MobileTileButtonClass.label}>{label}</span>
        <span className={MobileTileButtonClass.value}>{value}</span>
      </span>
    </button>
  );
}
