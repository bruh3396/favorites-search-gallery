import { Readable, computed } from "@/core/utils/reactive/signal";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const ChoicePickerClass = {
  root: "fsg-ChoicePicker",
  choice: "fsg-ChoicePicker-choice",
  check: "fsg-ChoicePicker-check"
} as const;

export interface ChoicePickerProps<Value extends string> {
  label: string;
  controlChoices: readonly ControlChoice<Value>[];
  value: Readable<Value>;
  onValueChange: (value: Value) => void;
}

export function ChoicePicker<Value extends string>({ label, controlChoices, value, onValueChange }: ChoicePickerProps<Value>): HTMLElement {
  return (
    <div className={ChoicePickerClass.root} role="radiogroup" aria-label={label}>
      {controlChoices.map(controlChoice => {
        const checked = computed(() => value.value === controlChoice.value);
        return (
          <button
            type="button"
            className={ChoicePickerClass.choice}
            role="radio"
            aria-checked={computed(() => String(checked.value))}
            onClick={() => onValueChange(controlChoice.value)}
          >
            {controlChoice.label}
            <span hidden={computed(() => !checked.value)}>{createIcon("check", ChoicePickerClass.check)}</span>
          </button>
        );
      })}
    </div>
  );
}
