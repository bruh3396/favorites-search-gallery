import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { PopoverClass } from "@/core/ui/components/shared/popover/popover";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/shared/text_assist/text_assist_binder";
import { fitTextarea } from "@/core/ui/textarea/textarea_fitter";
import { flattenLineBreaks } from "@/core/ui/textarea/line_break_flattener";

export const TextFieldClass = {
  root: "fsg-TextField",
  label: "fsg-TextField-label",
  control: "fsg-TextField-control",
  input: "fsg-TextField-input",
  popup: "fsg-TextField-popup",
  supportingText: "fsg-TextField-supportingText"
} as const;

const LINE_COUNT_PROPERTY = "--fsg-TextField-line-count";

export interface TextFieldProps {
  label: string;
  value: Readable<string>;
  maxLineCount?: number;
  supportingText?: Readable<string>;
  textAssist?: TextAssist;
  activeDescendantElement?: Readable<HTMLElement | null>;
  popupChild?: Child;
  onValueChange: (value: string) => void;
}

export function TextField({
  label, value, maxLineCount = 1, supportingText, textAssist, activeDescendantElement, popupChild, onValueChange
}: TextFieldProps): HTMLElement {
  const field = maxLineCount > 1 ? createTextarea(value, maxLineCount, onValueChange) : createInput(value, onValueChange);

  if (textAssist !== undefined) {
    bindTextAssist(field, { textAssist, activeDescendantElement });
  }
  return (
    <label className={TextFieldClass.root}>
      <span className={TextFieldClass.label}>{label}</span>
      <span className={TextFieldClass.control}>
        {field}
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

function createInput(value: Readable<string>, onValueChange: (value: string) => void): HTMLInputElement {
  return (
    <input
      className={TextFieldClass.input}
      type="text"
      spellcheck={false}
      value={value}
      onInput={event => onValueChange(event.currentTarget.value)}
    />
  ) as HTMLInputElement;
}

function createTextarea(value: Readable<string>, maxLineCount: number, onValueChange: (value: string) => void): HTMLTextAreaElement {
  return (
    <textarea
      className={TextFieldClass.input}
      rows={1}
      spellcheck={false}
      value={value}
      onInput={event => {
        flattenLineBreaks(event.currentTarget);
        onValueChange(event.currentTarget.value);
        fitTextarea(event.currentTarget, { sizedElement: event.currentTarget, lineCountProperty: LINE_COUNT_PROPERTY, maxLineCount });
      }}
      onFocus={event => fitTextarea(event.currentTarget, { sizedElement: event.currentTarget, lineCountProperty: LINE_COUNT_PROPERTY, maxLineCount })}
      onBlur={event => {
        event.currentTarget.scrollTop = 0;
      }}
    />
  ) as HTMLTextAreaElement;
}
