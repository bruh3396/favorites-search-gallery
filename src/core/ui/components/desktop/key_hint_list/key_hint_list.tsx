import { KeyCap } from "@/core/ui/components/desktop/key_cap/key_cap";
import { h } from "@/core/ui/h/h";

export const KeyHintListClass = {
  root: "fsg-KeyHintList",
  hint: "fsg-KeyHintList-hint"
} as const;

export interface KeyHintListProps {
  hints: readonly { readonly key: string; readonly label: string }[];
}

export function KeyHintList({ hints }: KeyHintListProps): HTMLElement {
  return (
    <span className={KeyHintListClass.root}>
      {hints.map(({ key, label }) => (
        <span className={KeyHintListClass.hint}>
          <KeyCap label={key} />
          {label}
        </span>
      ))}
    </span>
  );
}
