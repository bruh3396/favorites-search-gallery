import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";

export function formatSettingSummary(settingDescriptor: SettingDescriptor): string {
  return `${settingDescriptor.label}: ${formatSettingValue(settingDescriptor)}`;
}

function formatSettingValue(settingDescriptor: SettingDescriptor): string {
  switch (settingDescriptor.kind) {
    case "switch":
      return settingDescriptor.settingPreference.peek() ? "On" : "Off";
    case "choice":
      return settingDescriptor.labels[settingDescriptor.settingPreference.peek()];
    case "choices": {
      const { labels } = settingDescriptor;
      const selectedMembers = settingDescriptor.settingPreference.peek();
      return selectedMembers.length === 0 ? "None" : selectedMembers.map(member => labels[member]).join(", ");
    }
    default:
      return String(settingDescriptor.settingPreference.peek());
  }
}
