import { h } from "@/core/ui/h/h";

export const KeyBindingListNoteClass = {
  root: "fsg-KeyBindingListNote"
} as const;

export interface KeyBindingListNoteProps {
  message: string;
}

export function KeyBindingListNote({ message }: KeyBindingListNoteProps): HTMLElement {
  return <p className={KeyBindingListNoteClass.root}>{message}</p>;
}
