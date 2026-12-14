import { Reactive, h } from "@/core/ui/h/h";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ControlProps } from "@/core/ui/components/shared/control/control_props";
import { createIcon } from "@/core/ui/components/shared/icon/icon";

export const CheckboxClass = {
  root: "fsg-Checkbox",
  check: "fsg-Checkbox-check",
  mixed: "fsg-Checkbox-mixed"
} as const;

export interface CheckboxProps extends Omit<ControlProps<boolean>, "size"> {
  label: Reactive<string>;
  mixed?: Readable<boolean>;
}

export function Checkbox({ value, disabled = new Signal(false), onValueChange, label, mixed = new Signal(false) }: CheckboxProps): HTMLElement {
  return (
    <button
      className={CheckboxClass.root}
      type="button"
      role="checkbox"
      aria-label={label}
      aria-checked={computed(() => (mixed.value ? "mixed" : String(value.value)))}
      disabled={disabled}
      onClick={() => onValueChange(!value.peek())}
    >
      {createIcon("check", CheckboxClass.check)}
      {createIcon("subtract", CheckboxClass.mixed)}
    </button>
  );
}
