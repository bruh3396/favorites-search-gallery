import { PostListDock, PostListDockClass } from "@/core/app/post_list/desktop/overlay/dock/post_list_dock";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import POST_LIST_DOCK_CSS from "@/core/app/post_list/desktop/overlay/dock/post_list_dock.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  textarea: HTMLTextAreaElement;
  settings: HTMLElement;
  tile: HTMLElement;
  view: HTMLElement;
  settingsViewOpen: Signal<boolean>;
  closeSettingsView: () => void;
  query: Signal<string>;
  collapsed: Signal<boolean>;
  search: (query: string) => void;
  collapse: () => void;
  expand: () => void;
  addColumn: () => void;
  removeColumn: () => void;
  onFocusedChange: (focused: boolean) => void;
  dispose: () => void;
}

function setup({ collapsed = false } = {}): Setup {
  const settingsChild = document.createElement("button");
  const settingsViewChild = document.createElement("button");
  const settingsViewOpen = new Signal(false);
  const options = {
    scriptVersion: "2.0.0-dev",
    query: new Signal("landscape -ai_generated"),
    submittedQueries: new Signal(["forest", "lake"]),
    collapsed: new Signal(collapsed),
    getTextSpans: (): [] => [],
    search: vi.fn(),
    settingsViewOpen,
    closeSettingsView: vi.fn(() => {
      settingsViewOpen.value = false;
    }),
    collapse: vi.fn(),
    expand: vi.fn(),
    addColumn: vi.fn(),
    removeColumn: vi.fn(),
    onFocusedChange: vi.fn()
  };
  const textAssist = { textEdits: new Emitter<TextEdit>(), update: vi.fn(), close: vi.fn(), handleKey: vi.fn<(event: KeyboardEvent) => boolean>(() => false) };
  const { result: element, dispose } = render(document, () => (
    <PostListDock
      {...options}
      settingsChild={settingsChild}
      settingsViewChild={settingsViewChild}
      fieldPopupChild={null}
      textAssist={textAssist}
      activeDescendantElement={new Signal<HTMLElement | null>(null)}
    />
  ));

  document.body.append(element);
  return {
    ...options,
    element,
    textarea: element.querySelector("textarea")!,
    settings: element.querySelector<HTMLElement>("[role=group]")!,
    tile: settingsChild,
    view: settingsViewChild,
    dispose
  };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}

function press(target: EventTarget, key: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

  target.dispatchEvent(event);
  return event;
}

function isShown(element: HTMLElement): boolean {
  return element.closest("[hidden]") === null;
}

function isUsable(element: HTMLElement): boolean {
  return isShown(element) && element.closest("[inert]") === null;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("PostListDock", () => {
  test("starts the field with the query", () => {
    expect(setup().textarea.value).toBe("landscape -ai_generated");
  });

  test("searches for the typed text on Enter", () => {
    const { textarea, search } = setup();

    textarea.value = "forest";
    textarea.dispatchEvent(new Event("input"));
    const event = press(textarea, "Enter");

    expect([vi.mocked(search).mock.calls, event.defaultPrevented]).toEqual([[["forest"]], true]);
  });

  test("leaves Enter to the input method while it composes", () => {
    const { textarea, search } = setup();
    const event = new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true });

    textarea.dispatchEvent(event);
    expect([vi.mocked(search).mock.calls.length, event.defaultPrevented]).toEqual([0, false]);
  });

  test("leaves other keys in the field to the field", () => {
    const { textarea, search, collapse } = setup();
    const event = press(textarea, "a");

    expect([vi.mocked(search).mock.calls.length, vi.mocked(collapse).mock.calls.length, event.defaultPrevented]).toEqual([0, 0, false]);
  });

  test("recalls older searches on ↑ and newer ones on ↓, back to the query", () => {
    const { textarea } = setup();
    const shownTexts: string[] = [];

    for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown"]) {
      press(textarea, key);
      shownTexts.push(textarea.value);
    }
    expect(shownTexts).toEqual(["forest", "lake", "forest", "landscape -ai_generated"]);
  });

  test("searches for a recalled search on Enter", () => {
    const { textarea, search } = setup();

    press(textarea, "ArrowUp");
    press(textarea, "Enter");
    expect(vi.mocked(search).mock.calls).toEqual([["forest"]]);
  });

  test("leaves ↑ and ↓ to the suggestions while they take them", () => {
    const { textarea } = setup();

    textarea.addEventListener("keydown", event => event.preventDefault(), { capture: true });
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("landscape -ai_generated");
  });

  test("grows to the wrapped lines of its query, up to 6", () => {
    const { element, textarea } = setup();
    const lineCounts: string[] = [];

    textarea.style.lineHeight = "20px";

    for (const scrollHeight of [20, 60, 400]) {
      Object.defineProperty(textarea, "scrollHeight", { value: scrollHeight, configurable: true });
      textarea.dispatchEvent(new Event("input"));
      lineCounts.push(element.style.getPropertyValue("--fsg-SearchBox-line-count"));
    }
    expect(lineCounts).toEqual(["1", "3", "6"]);
  });

  test("collapses on Escape in the field", () => {
    const { textarea, collapse } = setup();

    press(textarea, "Escape");
    expect(collapse).toHaveBeenCalledOnce();
  });

  test("asks for one more column for smaller tiles and one fewer for larger tiles", () => {
    const { element, addColumn, removeColumn } = setup();

    findButton(element, "Shrink Tiles").click();
    findButton(element, "Enlarge Tiles").click();
    expect([vi.mocked(addColumn).mock.calls.length, vi.mocked(removeColumn).mock.calls.length]).toEqual([1, 1]);
  });

  test("shows the bar while expanded and only the search button while collapsed", () => {
    const { element, textarea, collapsed } = setup();
    const readShown = (): boolean[] => [isShown(textarea), isShown(findButton(element, "Search Rule34"))];
    const expandedShown = readShown();

    collapsed.value = true;
    expect([expandedShown, readShown()]).toEqual([[true, false], [false, true]]);
  });

  test("asks to expand and focuses the field when the search button is clicked", () => {
    const { element, textarea, collapsed, expand } = setup({ collapsed: true });

    vi.mocked(expand).mockImplementation(() => (collapsed.value = false));
    findButton(element, "Search Rule34").click();
    expect([vi.mocked(expand).mock.calls.length, document.activeElement === textarea]).toEqual([1, true]);
  });

  test("opens and closes the settings with the gear", () => {
    const { element, settings } = setup();
    const gear = findButton(element, "Settings");
    const states: [boolean, string | null][] = [[isShown(settings), gear.getAttribute("aria-expanded")]];

    gear.click();
    states.push([isShown(settings), gear.getAttribute("aria-expanded")]);
    gear.click();
    states.push([isShown(settings), gear.getAttribute("aria-expanded")]);
    expect(states).toEqual([[false, "false"], [true, "true"], [false, "false"]]);
  });

  test("keeps the settings open while their contents are used", () => {
    const { element, settings } = setup();

    findButton(element, "Settings").click();
    settings.querySelector("button")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(isShown(settings)).toBe(true);
  });

  test("closes the settings on a press outside the dock", () => {
    const { element, settings } = setup();

    findButton(element, "Settings").click();
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(isShown(settings)).toBe(false);
  });

  test("closes the settings on Escape and returns focus to the gear", () => {
    const { element, settings } = setup();
    const gear = findButton(element, "Settings");

    gear.click();
    press(settings.querySelector("button")!, "Escape");
    expect([isShown(settings), document.activeElement === gear]).toEqual([false, true]);
  });

  test("puts the view over the tiles while it's open, leaving only the uncovered one usable", () => {
    const { element, tile, view, settingsViewOpen } = setup();

    findButton(element, "Settings").click();
    const usableBefore = [isUsable(tile), isUsable(view)];

    settingsViewOpen.value = true;
    expect([usableBefore, [isUsable(tile), isUsable(view)]]).toEqual([[true, false], [false, true]]);
  });

  test("marks whichever of the tiles and the view is covered, for styling", () => {
    const { element, tile, view, settingsViewOpen } = setup();

    findButton(element, "Settings").click();
    settingsViewOpen.value = true;
    expect([tile.closest("[data-covered]") !== null, view.closest("[data-covered]") !== null]).toEqual([true, false]);
  });

  test("goes back from the view to the tiles on Escape, keeping the settings open", () => {
    const { element, settings, view, settingsViewOpen, closeSettingsView } = setup();

    findButton(element, "Settings").click();
    settingsViewOpen.value = true;
    press(view, "Escape");
    expect(closeSettingsView).toHaveBeenCalledOnce();
    expect(isShown(settings)).toBe(true);
  });

  test("opens the settings when a view opens", () => {
    const { settings, settingsViewOpen } = setup();

    settingsViewOpen.value = true;
    expect(isShown(settings)).toBe(true);
  });

  test("closes the view when the settings close, so they reopen on the tiles", () => {
    const { element, settingsViewOpen, closeSettingsView } = setup();
    const gear = findButton(element, "Settings");

    gear.click();
    settingsViewOpen.value = true;
    gear.click();
    expect(closeSettingsView).toHaveBeenCalledOnce();
  });

  test("closes the settings when the dock collapses", () => {
    const { element, settings, collapsed } = setup();

    findButton(element, "Settings").click();
    collapsed.value = true;
    collapsed.value = false;
    expect(isShown(settings)).toBe(false);
  });

  test("credits the app and its version under the settings", () => {
    const { element, settings } = setup();

    findButton(element, "Settings").click();
    expect(settings.textContent).toContain("Favorites Search Gallery2.0.0");
  });

  test("reports focus entering and leaving the dock", () => {
    const { textarea, onFocusedChange } = setup();
    const outsideButton = document.body.appendChild(document.createElement("button"));

    textarea.focus();
    outsideButton.focus();
    expect(vi.mocked(onFocusedChange).mock.calls).toEqual([[true], [false]]);
  });

  test("doesn't count focus on the search button as the dock's, so focusing it can't open the dock", () => {
    const { element, onFocusedChange } = setup({ collapsed: true });

    findButton(element, "Search Rule34").focus();
    expect(vi.mocked(onFocusedChange).mock.calls).toEqual([[false]]);
  });

  test("stops following once disposed", () => {
    const { textarea, query, dispose } = setup();

    dispose();
    query.value = "forest";
    expect(textarea.value).toBe("landscape -ai_generated");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListDockClass, POST_LIST_DOCK_CSS);
  });
});
