import { ControlSize } from "@/core/ui/components/shared/control/control_size";
import { ControlWidth } from "@/core/ui/components/shared/control/control_width";
import { h } from "@/core/ui/h/h";

export const SettingRowClass = {
  root: "fsg-SettingRow",
  label: "fsg-SettingRow-label",
  control: "fsg-SettingRow-control"
} as const;

export interface SettingRowProps {
  label: string;
  control: HTMLElement;
  controlSize?: ControlSize;
  controlWidth?: ControlWidth;
  onActivate?: () => void;
}

export function SettingRow({ label, control, controlSize = "medium", controlWidth = "fit", onActivate }: SettingRowProps): HTMLElement {
  const labelElement = <span className={SettingRowClass.label}>{label}</span>;

  control.ariaLabelledByElements = [labelElement];
  return (
    <div
      className={SettingRowClass.root}
      dataset={onActivate === undefined ? { size: controlSize } : { size: controlSize, activatable: "" }}
      onClick={event => {
        if (onActivate !== undefined && !control.contains(event.target as Node)) {
          onActivate();
        }
      }}
    >
      {labelElement}
      {controlWidth === "fill" ? <div className={SettingRowClass.control}>{control}</div> : control}
    </div>
  );
}
