import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { ControlChoice } from "@/core/ui/components/control/control_choice";
import { ControlSize } from "@/core/ui/components/control/control_size";
import { ControlWidth } from "@/core/ui/components/control/control_width";
import { Dropdown } from "@/core/ui/components/dropdown/dropdown";
import { MultiSelect } from "@/core/ui/components/multi_select/multi_select";
import { OptionMenuItem } from "@/core/ui/components/option_menu/option_menu_item";
import { Segmented } from "@/core/ui/components/segmented/segmented";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { SettingRow } from "@/core/ui/components/setting_row/setting_row";
import { Slider } from "@/core/ui/components/slider/slider";
import { Stepper } from "@/core/ui/components/stepper/stepper";
import { Switch } from "@/core/ui/components/switch/switch";
import { UnreachableError } from "@/core/utils/error/unreachable_error";
import { h } from "@/core/ui/h/h";

export interface SettingProps {
  descriptor: SettingDescriptor;
  controlSize?: ControlSize;
}

interface SettingControlProps<K extends SettingDescriptor["kind"] = SettingDescriptor["kind"]> {
  descriptor: Extract<SettingDescriptor, { kind: K }>;
  controlSize: ControlSize;
  controlWidth?: ControlWidth;
}

export function Setting({ descriptor: settingDescriptor, controlSize = "medium" }: SettingProps): HTMLElement {
  const controlWidth = chooseControlWidth(settingDescriptor);
  const control = <SettingControl descriptor={settingDescriptor} controlSize={controlSize} controlWidth={controlWidth} />;
  return (
    <SettingRow
      label={settingDescriptor.label}
      control={control}
      controlSize={controlSize}
      controlWidth={controlWidth}
      onActivate={createActivation(control)}
    />
  );
}

function chooseControlWidth(settingDescriptor: SettingDescriptor): ControlWidth {
  switch (settingDescriptor.kind) {
    case "choice":
      return "fill";
    case "slider":
    case "number":
      return "fill";
    default:
      return "fit";
  }
}

function createActivation(control: HTMLElement): (() => void) | undefined {
  return control.role === "switch" || control.role === "combobox" ? (): void => control.click() : undefined;
}

function SettingControl({ descriptor: settingDescriptor, controlSize, controlWidth }: SettingControlProps): HTMLElement {
  switch (settingDescriptor.kind) {
    case "switch":
      return <SwitchControl descriptor={settingDescriptor} controlSize={controlSize} />;
    case "choice":
      return <ChoiceControl descriptor={settingDescriptor} controlSize={controlSize} controlWidth={controlWidth} />;
    case "choices":
      return <ChoicesControl descriptor={settingDescriptor} controlSize={controlSize} />;
    case "number":
      return <NumberControl descriptor={settingDescriptor} controlSize={controlSize} controlWidth={controlWidth} />;
    case "slider":
      return <SliderControl descriptor={settingDescriptor} controlSize={controlSize} controlWidth={controlWidth} />;
    default:
      throw new UnreachableError(settingDescriptor);
  }
}

function SwitchControl({ descriptor: { settingPreference, disabled }, controlSize }: SettingControlProps<"switch">): HTMLElement {
  return <Switch value={settingPreference} disabled={disabled} size={controlSize} onValueChange={next => settingPreference.set(next)} />;
}

function ChoiceControl({ descriptor: choiceSettingDescriptor, controlSize, controlWidth }: SettingControlProps<"choice">): HTMLElement {
  const { settingPreference, disabled, control, onPreview, switchSettingDescriptors = [] } = choiceSettingDescriptor;
  const props = {
    controlChoices: createChoices(choiceSettingDescriptor),
    value: settingPreference,
    disabled,
    size: controlSize,
    controlWidth,
    onValueChange: (next: string): void => settingPreference.set(next)
  };

  if (control === "segmented") {
    return <Segmented<string> {...props} />;
  }
  return <Dropdown<string> {...props} onPreview={onPreview} trailingOptionMenuItems={switchSettingDescriptors.map(createSwitchOptionMenuItem)} />;
}

function createSwitchOptionMenuItem({ label, settingPreference, disabled }: Extract<SettingDescriptor, { kind: "switch" }>): OptionMenuItem {
  return { label, selected: settingPreference, disabled, keepsOpen: true, onChoose: () => settingPreference.set(!settingPreference.peek()) };
}

function ChoicesControl({ descriptor: choicesSettingDescriptor, controlSize }: SettingControlProps<"choices">): HTMLElement {
  const { settingPreference, disabled } = choicesSettingDescriptor;
  return (
    <MultiSelect<string>
      controlChoices={createChoices(choicesSettingDescriptor)}
      value={settingPreference}
      disabled={disabled}
      size={controlSize}
      onValueChange={next => settingPreference.set(next)}
    />
  );
}

function NumberControl({
  descriptor: { settingPreference, disabled, label, min, max, step, writeOnEveryStep = false, scheduler },
  controlSize,
  controlWidth
}: SettingControlProps<"number">): HTMLElement {
  const draft = new Signal(settingPreference.peek());
  const write = (next: number): void => settingPreference.set(next);
  const preview = (next: number): void => {
    draft.value = next;
  };

  effect(() => {
    draft.value = settingPreference.value;
  });
  return (
    <Stepper
      label={label}
      min={min}
      max={max}
      step={step}
      size={controlSize}
      controlWidth={controlWidth}
      scheduler={scheduler}
      disabled={disabled}
      value={draft}
      onValueChange={writeOnEveryStep ? write : preview}
      onValueCommit={writeOnEveryStep ? undefined : write}
    />
  );
}

function SliderControl({
  descriptor: { settingPreference, disabled, label, min, max, step, inverted = false },
  controlSize,
  controlWidth
}: SettingControlProps<"slider">): HTMLElement {
  const toPosition = (value: number): number => (inverted ? min + max - value : value);
  return (
    <Slider
      label={label}
      min={min}
      max={max}
      step={step}
      size={controlSize}
      controlWidth={controlWidth}
      disabled={disabled}
      value={computed(() => toPosition(settingPreference.value))}
      onValueChange={next => settingPreference.set(toPosition(next))}
    />
  );
}

function createChoices(descriptor: Extract<SettingDescriptor, { kind: "choice" | "choices" }>): ControlChoice<string>[] {
  const { members, labels } = descriptor;
  const icons = descriptor.kind === "choice" ? descriptor.icons : undefined;
  return members.map(member => ({ value: member, label: labels[member], icon: icons?.[member] }));
}
