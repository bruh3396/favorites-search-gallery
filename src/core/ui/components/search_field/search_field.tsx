import { Child, h } from "@/core/ui/h/h";
import { PopoverClass } from "@/core/ui/components/popover/popover";
import { Readable } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/text_assist/text_assist_binder";
import { createIcon } from "@/core/ui/components/icon/icon";

export const SearchFieldClass = {
  root: "fsg-SearchField",
  icon: "fsg-SearchField-icon",
  input: "fsg-SearchField-input",
  popup: "fsg-SearchField-popup"
} as const;

export interface SearchFieldProps {
  label: string;
  value: Readable<string>;
  textAssist?: TextAssist;
  activeDescendantElement?: Readable<HTMLElement | null>;
  popupChild?: Child;
  trailingChild?: Child;
  onValueChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  onFocusChange?: (isFocused: boolean) => void;
}

export function SearchField({
  label, value, textAssist, activeDescendantElement, popupChild, trailingChild, onValueChange, onSubmit, onFocusChange
}: SearchFieldProps): HTMLElement {
  const input = (
    <input
      className={SearchFieldClass.input}
      type="search"
      placeholder={label}
      aria-label={label}
      autocapitalize="off"
      autocomplete="off"
      spellcheck={false}
      value={value}
      onInput={event => onValueChange(event.currentTarget.value)}
      onFocus={() => onFocusChange?.(true)}
      onBlur={() => onFocusChange?.(false)}
    />
  ) as HTMLInputElement;

  if (textAssist !== undefined) {
    bindTextAssist(input, { textAssist, activeDescendantElement });
  }

  if (onSubmit !== undefined) {
    input.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.key !== "Enter" || event.isComposing) {
        return;
      }
      event.preventDefault();
      onSubmit(input.value);
    });
  }
  return (
    <label className={SearchFieldClass.root}>
      {createIcon("search", SearchFieldClass.icon)}
      {input}
      {trailingChild}
      {popupChild !== undefined && (
        <div className={`${PopoverClass.root} ${SearchFieldClass.popup}`} onClick={event => event.preventDefault()}>{popupChild}</div>
      )}
    </label>
  );
}
