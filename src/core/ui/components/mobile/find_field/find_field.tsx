import { Child, h } from "@/core/ui/h/h";
import { Readable } from "@/core/utils/reactive/signal";
import { createIcon } from "@/core/ui/components/shared/icon/icon";

export const FindFieldClass = {
  root: "fsg-FindField",
  icon: "fsg-FindField-icon",
  input: "fsg-FindField-input"
} as const;

export interface FindFieldProps {
  label: string;
  value: Readable<string>;
  trailingChild?: Child;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  onFocusChange: (isFocused: boolean) => void;
}

export function FindField({ label, value, trailingChild, onValueChange, onSubmit, onFocusChange }: FindFieldProps): HTMLElement {
  return (
    <label className={FindFieldClass.root}>
      {createIcon("search", FindFieldClass.icon)}
      <input
        className={FindFieldClass.input}
        type="search"
        placeholder={label}
        aria-label={label}
        autocapitalize="off"
        autocomplete="off"
        spellcheck={false}
        value={value}
        onInput={event => onValueChange(event.currentTarget.value)}
        onKeydown={event => {
          if (event.defaultPrevented || event.key !== "Enter" || event.isComposing) {
            return;
          }
          event.preventDefault();
          onSubmit();
        }}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
      />
      {trailingChild}
    </label>
  );
}
