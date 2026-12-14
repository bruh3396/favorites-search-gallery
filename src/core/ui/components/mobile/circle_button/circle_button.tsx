import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Reactive, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";

export const CircleButtonClass = {
  root: "fsg-CircleButton",
  icon: "fsg-CircleButton-icon"
} as const;

export interface CircleButtonProps {
  icon: Reactive<Icon>;
  label: Reactive<string>;
  look: "plain" | "outlined" | "filled";
  pressed?: Readable<boolean>;
  disabled?: Readable<boolean>;
  className?: string;
  onClick: () => void;
}

export function CircleButton({ icon, label, look, pressed, disabled, className, onClick }: CircleButtonProps): HTMLElement {
  return (
    <button
      type="button"
      className={className === undefined ? CircleButtonClass.root : `${CircleButtonClass.root} ${className}`}
      aria-label={label}
      title={label}
      data-look={look}
      aria-pressed={pressed === undefined ? undefined : computed(() => String(pressed.value))}
      disabled={disabled}
      onClick={onClick}
    >
      {createIcon(icon, CircleButtonClass.icon)}
    </button>
  );
}
