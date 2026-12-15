import { FAVORITES_COMMAND_DEFINITIONS, FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { describe, expect, test, vi } from "vitest";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { Signal } from "@/core/utils/reactive/signal";
import { announceFavoritesCommandResults } from "@/core/app/favorites/desktop/commands/favorites_command_result_announcer";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_descriptors";
import { createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const FAVORITES_COMMANDS = Object.keys(FAVORITES_COMMAND_DEFINITIONS) as FavoritesCommand[];

function setup(): {
  announcedHandlers: CommandHandlers<FavoritesCommand>;
  favoritesPreferences: FavoritesPreferences;
  runCommands: FavoritesCommand[];
  announcements: string[];
} {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const focusedFavoritesGridPreferences = createFocusedFavoritesGridPreferences({
    favoritesWorkspace: { splitViewTabActive: new Signal(false) }, favoritesPreferences
  });
  const settingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences,
    focusedFavoritesGridPreferences,
    sharedPreferences: createSharedPreferences(localKeyedValues, "light", { setColorScheme: vi.fn() }),
    onThemePreview: () => undefined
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
    favoritesPreferences.lightbox.mode.set("simple");
    announcedHandlers.cycleGalleryMode();
    expect(announcements).toEqual(["Layout: Native", "Gallery: Simple"]);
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
