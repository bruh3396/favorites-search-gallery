import { CardRow } from "@/core/ui/components/mobile/card_row/card_row";
import { CardSection } from "@/core/ui/components/mobile/card_section/card_section";
import { MobileSwitch } from "@/core/ui/components/mobile/mobile_switch/mobile_switch";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

type ChoiceSettingDescriptor = Omit<Extract<SettingDescriptor, { kind: "choice" }>, "control" | "icons" | "onPreview">;

export interface SettingsListProps<SettingId extends string> {
  settingsLayout: readonly { readonly title: string; readonly settingIds: readonly SettingId[] }[];
  settingDescriptors: Readonly<Record<SettingId, Extract<SettingDescriptor, { kind: "switch" }> | ChoiceSettingDescriptor>>;
  openChoicePicker: (choiceSettingDescriptor: ChoiceSettingDescriptor) => void;
}

export function SettingsList<SettingId extends string>({
  settingsLayout, settingDescriptors, openChoicePicker
}: SettingsListProps<SettingId>): HTMLElement {
  return (
    <div>
      {settingsLayout.map(({ title, settingIds }) => (
        <CardSection title={title}>
          {settingIds.map(settingId => {
            const settingDescriptor = settingDescriptors[settingId];

            if (settingDescriptor.kind === "switch") {
              const { label, settingPreference } = settingDescriptor;
              return (
                <CardRow
                  label={label}
                  trailingChild={<MobileSwitch label={label} value={settingPreference} onValueChange={value => settingPreference.set(value)} />}
                />
              );
            }
            const { label, labels, settingPreference } = settingDescriptor;
            return (
              <CardRow
                label={label}
                trailingChild={computed(() => labels[settingPreference.value])}
                onClick={() => openChoicePicker(settingDescriptor)}
              />
            );
          })}
        </CardSection>
      ))}
    </div>
  );
}
