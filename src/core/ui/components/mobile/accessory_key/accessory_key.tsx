import { h } from "@/core/ui/h/h";

export const AccessoryKeyClass = {
  root: "fsg-AccessoryKey"
} as const;

export interface AccessoryKeyProps {
  glyph: string;
  label: string;
  tone?: "muted";
  onClick: () => void;
}

export function AccessoryKey({ glyph, label, tone, onClick }: AccessoryKeyProps): HTMLElement {
  return <button type="button" className={AccessoryKeyClass.root} aria-label={label} data-tone={tone} onClick={onClick}>{glyph}</button>;
}
