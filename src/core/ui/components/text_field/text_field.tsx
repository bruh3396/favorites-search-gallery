import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { PopoverClass } from "@/core/ui/components/popover/popover";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/text_assist/text_assist_binder";

export const TextFieldClass = {
  root: "fsg-TextField",
  label: "fsg-TextField-label",
  control: "fsg-TextField-control",
  input: "fsg-TextField-input",
  popup: "fsg-TextField-popup",
  supportingText: "fsg-TextField-supportingText"
} as const;

export interface TextFieldProps {
  label: string;
  value: Readable<string>;
  supportingText?: Readable<string>;
  textAssist?: TextAssist;
  activeDescendantElement?: Readable<HTMLElement | null>;
  popupChild?: Child;
  onValueChange: (value: string) => void;
}

export function TextField({ label, value, supportingText, textAssist, activeDescendantElement, popupChild, onValueChange }: TextFieldProps): HTMLElement {
  const input = (
    <input
      className={TextFieldClass.input}
      type="text"
      spellcheck={false}
      value={value}
      onInput={event => onValueChange(event.currentTarget.value)}
    />
  ) as HTMLInputElement;

  if (textAssist !== undefined) {
    bindTextAssist(input, { textAssist, activeDescendantElement });
  }
  return (
    <label className={TextFieldClass.root}>
      <span className={TextFieldClass.label}>{label}</span>
      <span className={TextFieldClass.control}>
        {input}
        {popupChild !== undefined && (
          <div className={`${PopoverClass.root} ${TextFieldClass.popup}`} onClick={event => event.preventDefault()}>{popupChild}</div>
        )}
      </span>
      {supportingText && (
        <span className={TextFieldClass.supportingText} hidden={computed(() => supportingText.value === "")}>
          {supportingText}
        </span>
      )}
    </label>
  );
}
