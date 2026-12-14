import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Reactive, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";

export const ButtonClass = {
  root: "fsg-Button",
  icon: "fsg-Button-icon"
} as const;

type ButtonEmphasis = "outlined" | "filled" | "destructive";

type ButtonSize = "medium" | "large";

export interface ButtonProps {
  label: Reactive<string>;
  icon?: Icon;
  emphasis?: ButtonEmphasis;
  size?: ButtonSize;
  pressed?: Readable<boolean>;
  disabled?: Reactive<boolean>;
  type?: "button" | "submit";
  className?: string;
  onClick?: () => void;
}

export function Button({
  label, icon, emphasis: buttonEmphasis = "outlined", size: buttonSize = "medium", pressed, disabled, type = "button", className, onClick
}: ButtonProps): HTMLElement {
  return (
    <button
      className={className === undefined ? ButtonClass.root : `${ButtonClass.root} ${className}`}
      type={type}
      data-emphasis={buttonEmphasis}
      data-size={buttonSize}
      aria-pressed={pressed === undefined ? undefined : computed(() => String(pressed.value))}
      disabled={disabled}
      onClick={onClick}
    >
      {icon === undefined ? null : createIcon(icon, ButtonClass.icon)}
      {label}
    </button>
  );
}
