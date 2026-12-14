import { Child, h } from "@/core/ui/h/h";
import { createIcon } from "@/core/ui/components/shared/icon/icon";

export const InputChipClass = {
  root: "fsg-InputChip",
  remove: "fsg-InputChip-remove",
  removeIcon: "fsg-InputChip-removeIcon"
} as const;

export interface InputChipProps {
  label: string;
  remove: () => void;
  className?: string;
  children?: Child;
}

export function InputChip({ label, remove, className, children }: InputChipProps): HTMLElement {
  return (
    <span className={className === undefined ? InputChipClass.root : `${InputChipClass.root} ${className}`}>
      {children ?? label}
      <button type="button" className={InputChipClass.remove} aria-label={`Remove ${label}`} onClick={remove}>
        {createIcon("close", InputChipClass.removeIcon)}
      </button>
    </span>
  );
}
