import { Child, h } from "@/core/ui/h/h";

export const SettingGroupClass = {
  root: "fsg-SettingGroup"
} as const;

export interface SettingGroupProps {
  children?: Child;
}

export function SettingGroup({ children }: SettingGroupProps): HTMLElement {
  return <div className={SettingGroupClass.root}>{children}</div>;
}
