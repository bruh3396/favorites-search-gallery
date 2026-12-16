import { MobilePostListSettingsDependencies, composeMobilePostListSettings } from "@/core/app/post_list/mobile/settings/mobile_post_list_settings_composer";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

type Status = ApiConnection["status"]["value"];

interface Setup {
  root: HTMLElement;
  mobilePostListPreferences: MobilePostListSettingsDependencies["mobilePostListPreferences"];
  apiStatus: Signal<Status>;
  apiConnection: MobilePostListSettingsDependencies["apiConnection"];
  backStack: MobilePostListSettingsDependencies["backStack"];
}

function setup(): Setup {
  const { mobilePostList: mobilePostListPreferences } = createStoredTree(
    MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobilePostList"]
  );
  const apiStatus = new Signal<Status>({ kind: "off" });
  const apiConnection: MobilePostListSettingsDependencies["apiConnection"] = {
    status: computed(() => apiStatus.value),
    connect: vi.fn(() => Promise.resolve()),
    connectAutomatically: vi.fn(() => Promise.resolve()),
    disconnect: vi.fn()
  };
  const backStack: MobilePostListSettingsDependencies["backStack"] = {
    openLayer: vi.fn((open: Signal<boolean>) => {
      open.value = true;
    }),
    back: vi.fn()
  };
  const { result: root } = render(document, () => composeMobilePostListSettings({
    mobilePostListPreferences, apiConnection, backStack,
    remotePages: { accountOptionsUrl: (): string => "#account-options" },
    open: new Signal(true),
    scheduler: new MemoryScheduler()
  }));
  return { root, mobilePostListPreferences, apiStatus, apiConnection, backStack };
}

function readTileLabels(root: HTMLElement): (string | null)[] {
  return [...root.querySelectorAll("section[aria-label='Settings'] button")].map(button => button.getAttribute("aria-label"));
}

function tapTile(root: HTMLElement, label: string): void {
  root.querySelector<HTMLElement>(`section[aria-label='Settings'] button[aria-label^='${label}:']`)!.click();
}

describe("composeMobilePostListSettings", () => {
  test("shows every setting as a tile with its current value", () => {
    const tileLabels = ["Layout: Column", "Tile Size: Large", "Quality: Medium", "Favorites: Marked", "Heart: Off", "API: Off"];

    expect(readTileLabels(setup().root)).toEqual(tileLabels);
  });

  test("cycles a setting to its next value when its tile is tapped", () => {
    const { root, mobilePostListPreferences } = setup();
    const { grid } = mobilePostListPreferences;

    for (const label of ["Layout", "Quality", "Favorites", "Heart"]) {
      tapTile(root, label);
    }
    expect([grid.layout.value, grid.thumbnailQuality.value, grid.favoriteIndicator.value, grid.tileHeartVisibility.value])
      .toEqual(["square", "high", "dimmed", "always"]);
  });

  test("stores the next Tile Size as its column count", () => {
    const { root, mobilePostListPreferences } = setup();

    tapTile(root, "Tile Size");
    expect(mobilePostListPreferences.grid.columnCount.value).toBe(4);
  });

  test("shows the API as On once connected", () => {
    const { root, apiStatus } = setup();

    apiStatus.value = { kind: "on" };
    expect(readTileLabels(root).at(-1)).toBe("API: On");
  });

  test("opens the API view over the sheet, connecting from it", () => {
    const { root, apiConnection, backStack } = setup();
    const apiSheet = root.querySelector<HTMLElement>("section[aria-label='API']")!;
    const wasInert = apiSheet.inert;

    tapTile(root, "API");
    [...apiSheet.querySelectorAll("button")].find(button => button.textContent === "Connect Automatically")!.click();
    expect([wasInert, apiSheet.inert, vi.mocked(backStack.openLayer).mock.calls.length]).toEqual([true, false, 1]);
    expect(apiConnection.connectAutomatically).toHaveBeenCalledOnce();
  });

  test("connects with pasted credentials and disconnects from the API view", () => {
    const { root, apiStatus, apiConnection } = setup();
    const apiSheet = root.querySelector<HTMLElement>("section[aria-label='API']")!;
    const paste = new Event("paste", { bubbles: true, cancelable: true });

    tapTile(root, "API");
    Object.assign(paste, { clipboardData: { getData: (): string => "&api_key=a&user_id=7" } });
    apiSheet.querySelector("input")!.dispatchEvent(paste);
    apiStatus.value = { kind: "on" };
    [...apiSheet.querySelectorAll("button")].find(button => button.textContent === "Disconnect")!.click();
    expect(apiConnection.connect).toHaveBeenCalledExactlyOnceWith("&api_key=a&user_id=7");
    expect(apiConnection.disconnect).toHaveBeenCalledOnce();
  });

  test.each(["Settings", "API"])("closes the %s sheet from its scrim", label => {
    const { root, backStack } = setup();

    root.querySelector<HTMLElement>(`section[aria-label='${label}']`)!.parentElement!.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect(backStack.back).toHaveBeenCalledOnce();
  });
});
