import { MobileFavoritesWelcomeDependencies, composeMobileFavoritesWelcome } from "@/core/app/favorites/mobile/welcome/mobile_favorites_welcome_composer";
import { afterEach, describe, expect, test, vi } from "vitest";
import { BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  root: HTMLElement;
  welcomeOpen: Signal<boolean>;
  welcomeSeen: StoredValue<boolean>;
  backStack: MobileFavoritesWelcomeDependencies["backStack"];
  navigator: MemoryNavigator;
  findButton: (name: string) => HTMLButtonElement;
}

function setup(): Setup {
  const welcomeOpen = new Signal(false);
  const welcomeSeen = createStoredValue(false);
  const backStack: MobileFavoritesWelcomeDependencies["backStack"] = { back: vi.fn() };
  const navigator = new MemoryNavigator();
  const { result: root } = render(document, () => composeMobileFavoritesWelcome({
    welcomeOpen, welcomeSeen, backStack, navigator, scheduler: new MemoryScheduler()
  }));

  document.body.append(root);
  return {
    root,
    welcomeOpen,
    welcomeSeen,
    backStack,
    navigator,
    findButton: name => [...root.querySelectorAll("button")].find(button => button.textContent?.trim() === name)!
  };
}

describe("composeMobileFavoritesWelcome", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  test("remembers it was seen once it opens", () => {
    const { welcomeOpen, welcomeSeen } = setup();
    const wasSeenBeforeOpening = welcomeSeen.peek();

    welcomeOpen.value = true;
    expect([wasSeenBeforeOpening, welcomeSeen.peek()]).toEqual([false, true]);
  });

  test("shows its sheet only while open", () => {
    const { root, welcomeOpen } = setup();
    const sheet = root.querySelector<HTMLElement>("section[aria-label='Welcome']")!;
    const wasInert = sheet.inert;

    welcomeOpen.value = true;
    expect([wasInert, sheet.inert]).toEqual([true, false]);
  });

  test("closes as Back would from Got It or the scrim", () => {
    const { root, welcomeOpen, backStack, findButton } = setup();

    welcomeOpen.value = true;
    findButton("Got It").click();
    root.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect(backStack.back).toHaveBeenCalledTimes(2);
  });

  test("opens the demos and the repository", () => {
    const { navigator, findButton } = setup();

    findButton("Demos").click();
    findButton("Star").click();
    expect(navigator.opened).toEqual([HELP_LINKS.demos.url, HELP_LINKS.repository.url]);
  });
});
