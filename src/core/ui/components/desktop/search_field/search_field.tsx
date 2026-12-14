import { Child, h } from "@/core/ui/h/h";
import { PopoverClass } from "@/core/ui/components/shared/popover/popover";
import { Readable } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/shared/text_assist/text_assist_binder";
import { createIcon } from "@/core/ui/components/shared/icon/icon";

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
  onValueChange: (value: string) => void;
  onSubmit?: (value: string) => void;
}

export function SearchField({ label, value, textAssist, activeDescendantElement, popupChild, onValueChange, onSubmit }: SearchFieldProps): HTMLElement {
  const input = (
    <input
      className={SearchFieldClass.input}
      type="search"
      placeholder={label}
      aria-label={label}
      spellcheck={false}
      value={value}
      onInput={event => onValueChange(event.currentTarget.value)}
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
      {popupChild !== undefined && (
        <div className={`${PopoverClass.root} ${SearchFieldClass.popup}`} onClick={event => event.preventDefault()}>{popupChild}</div>
      )}
    </label>
  );
}
