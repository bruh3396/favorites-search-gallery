import { Occurrence } from "@/core/utils/reactive/occurrence";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";

export interface TextAssist {
  readonly textEdits: Occurrence<TextEdit>;
  update(text: string, caret: number): void;
  close(): void;
  handleKey(event: KeyboardEvent): boolean;
}
