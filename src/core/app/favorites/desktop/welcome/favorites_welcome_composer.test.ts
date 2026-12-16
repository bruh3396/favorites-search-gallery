import { afterEach, describe, expect, test } from "vitest";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { composeFavoritesWelcome } from "@/core/app/favorites/desktop/welcome/favorites_welcome_composer";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  dialog: HTMLDialogElement;
  welcomeOpen: Signal<boolean>;
  welcomeSeen: StoredValue<boolean>;
  navigator: MemoryNavigator;
  findButton: (name: string) => HTMLButtonElement;
}

function setup(): Setup {
  const welcomeOpen = new Signal(false);
  const welcomeSeen = createStoredValue(false);
  const navigator = new MemoryNavigator();
  const { result } = render(document, () => composeFavoritesWelcome({ welcomeOpen, welcomeSeen, navigator }));
  const dialog = result as HTMLDialogElement;

  document.body.append(dialog);
  return {
    dialog,
    welcomeOpen,
    welcomeSeen,
    navigator,
    findButton: name => [...dialog.querySelectorAll("button")].find(button => button.textContent?.trim() === name)!
  };
}

describe("composeFavoritesWelcome", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  test("remembers it was seen once it opens", () => {
    const { welcomeOpen, welcomeSeen } = setup();
    const wasSeenBeforeOpening = welcomeSeen.peek();

    welcomeOpen.value = true;
    expect([wasSeenBeforeOpening, welcomeSeen.peek()]).toEqual([false, true]);
  });

  test("closes once dismissed", () => {
    const { dialog, welcomeOpen, findButton } = setup();

    welcomeOpen.value = true;
    findButton("Got It").click();
    expect([dialog.open, welcomeOpen.peek()]).toEqual([false, false]);
  });

  test("opens the demos and the repository", () => {
    const { welcomeOpen, navigator, findButton } = setup();

    welcomeOpen.value = true;
    findButton("Demos").click();
    findButton("Star").click();
    expect(navigator.opened).toEqual([HELP_LINKS.demos.url, HELP_LINKS.repository.url]);
  });
});
