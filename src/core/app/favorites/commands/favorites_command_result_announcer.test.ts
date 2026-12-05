import { FAVORITES_COMMAND_DEFINITIONS, FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { describe, expect, test, vi } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { announceFavoritesCommandResults } from "@/core/app/favorites/commands/favorites_command_result_announcer";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const FAVORITES_COMMANDS = Object.keys(FAVORITES_COMMAND_DEFINITIONS) as FavoritesCommand[];

function setup(): {
  announcedHandlers: CommandHandlers<FavoritesCommand>;
  favoritesPreferences: AppPreferences["favorites"];
  runCommands: FavoritesCommand[];
  announcements: string[];
} {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const settingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences,
    sharedPreferences: createSharedPreferences(localKeyedValues, "light", { setColorScheme: vi.fn() }),
    onThemePreview: () => undefined,
    scheduler: new MemoryScheduler()
  });
  const runCommands: FavoritesCommand[] = [];
  const announcements: string[] = [];
  const handlers = Object.fromEntries(FAVORITES_COMMANDS.map(favoritesCommand => [
    favoritesCommand, (): void => {
      runCommands.push(favoritesCommand);

      if (favoritesCommand === "cycleLayout") {
        favoritesPreferences.grid.layout.set("flow");
      }
    }
  ])) as CommandHandlers<FavoritesCommand>;
  const announcedHandlers = announceFavoritesCommandResults(handlers, settingDescriptors, message => announcements.push(message));
  return { announcedHandlers, favoritesPreferences, runCommands, announcements };
}

describe("announceFavoritesCommandResults", () => {
  test("runs every command", () => {
    const { announcedHandlers, runCommands } = setup();

    FAVORITES_COMMANDS.forEach(favoritesCommand => announcedHandlers[favoritesCommand]());
    expect(runCommands).toEqual(FAVORITES_COMMANDS);
  });

  test("announces the setting a command changed, as it reads after the command", () => {
    const { announcedHandlers, favoritesPreferences, announcements } = setup();

    favoritesPreferences.grid.layout.set("row");
    announcedHandlers.cycleLayout();
    favoritesPreferences.pagination.infiniteScroll.set(true);
    announcedHandlers.toggleInfiniteScroll();
    expect(announcements).toEqual(["Layout: Native", "Infinite Scroll: On"]);
  });

  test("stays silent for commands whose result is in view", () => {
    const { announcedHandlers, announcements } = setup();

    announcedHandlers.toggleZen();
    announcedHandlers.increaseTileSize();
    announcedHandlers.toggleColorScheme();
    announcedHandlers.toggleGlass();
    announcedHandlers.goToNextPage();
    expect(announcements).toEqual([]);
  });
});
