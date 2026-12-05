import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { formatSettingSummary } from "@/core/ui/settings/setting_summary_formatter";

type FavoritesSettingDescriptors = ReturnType<typeof createFavoritesSettingDescriptors>;

const ANNOUNCED_SETTING_BY_COMMAND: Readonly<Partial<Record<FavoritesCommand, keyof FavoritesSettingDescriptors>>> = {
  cycleLayout: "layout",
  cycleThumbnailQuality: "thumbnailQuality",
  cycleTileHeartVisibility: "tileHeartVisibility",
  cycleTheme: "theme",
  cycleGalleryMode: "lightboxMode",
  toggleEnhancedPostsPage: "postListEnabled",
  toggleInfiniteScroll: "infiniteScroll",
  increasePageSize: "pageSize",
  decreasePageSize: "pageSize"
};

export function announceFavoritesCommandResults(
  handlers: CommandHandlers<FavoritesCommand>,
  settingDescriptors: FavoritesSettingDescriptors,
  announce: (message: string) => void
): CommandHandlers<FavoritesCommand> {
  const entries = Object.entries(handlers) as Array<[FavoritesCommand, () => void]>;
  return Object.fromEntries(entries.map(([favoritesCommand, run]) => [
    favoritesCommand, (): void => {
      run();
      const announcedSetting = ANNOUNCED_SETTING_BY_COMMAND[favoritesCommand];

      if (announcedSetting !== undefined) {
        announce(formatSettingSummary(settingDescriptors[announcedSetting]));
      }
    }
  ])) as CommandHandlers<FavoritesCommand>;
}
