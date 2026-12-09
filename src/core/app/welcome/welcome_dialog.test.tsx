import { WelcomeDialog, WelcomeDialogClass, WelcomeDialogProps } from "@/core/app/welcome/welcome_dialog";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import WELCOME_DIALOG_CSS from "@/core/app/welcome/welcome_dialog.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(): {
  dialog: HTMLDialogElement;
  isOpen: Signal<boolean>;
  postListEnabled: Signal<boolean>;
  welcomeDialogProps: WelcomeDialogProps;
  findButton: (name: string) => HTMLButtonElement;
  readLabels: () => string[];
} {
  const isOpen = new Signal(false);
  const postListEnabled = new Signal(false);
  const welcomeDialogProps: WelcomeDialogProps = {
    isOpen,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [{ icon: "appWindow", label: "Tabs" }, { icon: "tag", label: "Expansion" }],
    postListEnabled,
    enablePostList: vi.fn(),
    openDemos: vi.fn(),
    openRepository: vi.fn(),
    onClose: vi.fn()
  };
  const { result: dialog } = render(document, () => <WelcomeDialog {...welcomeDialogProps} /> as HTMLDialogElement);

  document.body.append(dialog);
  return {
    dialog,
    isOpen,
    postListEnabled,
    welcomeDialogProps,
    findButton: name => [...dialog.querySelectorAll("button")].find(button => button.textContent?.trim() === name)!,
    readLabels: () => [...dialog.querySelectorAll(`.${WelcomeDialogClass.label}`)].map(label => label.textContent ?? "")
  };
}

describe("WelcomeDialog", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      }
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) {
        if (this.open) {
          this.open = false;
          this.dispatchEvent(new Event("close"));
        }
      }
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
    document.body.replaceChildren();
  });

  test("styles every class it lists", () => {
    expectClassesStyled(WelcomeDialogClass, WELCOME_DIALOG_CSS);
  });

  test("shows as a modal while open and closes when it isn't", () => {
    const { dialog, isOpen } = setup();

    expect(dialog.open).toBe(false);
    isOpen.value = true;
    expect(dialog.open).toBe(true);
    isOpen.value = false;
    expect(dialog.open).toBe(false);
  });

  test("lists the main feature, the features, the posts page, and the star in order", () => {
    expect(setup().readLabels()).toEqual(["Gallery Search", "Tabs", "Expansion", "Posts Page", "Star"]);
  });

  test("marks only the main feature's tile, for styling", () => {
    const { dialog } = setup();
    const tiles = [...dialog.querySelectorAll(`.${WelcomeDialogClass.tile}`)];

    expect(tiles.map(tile => tile.hasAttribute("data-main"))).toEqual([true, false, false, false, false]);
  });

  test("reports closing through Got It", () => {
    const { isOpen, findButton, welcomeDialogProps } = setup();

    isOpen.value = true;
    findButton("Got It").click();
    expect(welcomeDialogProps.onClose).toHaveBeenCalledOnce();
  });

  test("asks to enable the posts page, then shows it pressed and disabled", () => {
    const { postListEnabled, findButton, welcomeDialogProps } = setup();

    findButton("Turn On").click();
    expect(welcomeDialogProps.enablePostList).toHaveBeenCalledOnce();
    postListEnabled.value = true;
    expect(findButton("Turn On").disabled).toBe(true);
    expect(findButton("Turn On").getAttribute("aria-pressed")).toBe("true");
  });

  test("opens the demos and the repository", () => {
    const { findButton, welcomeDialogProps } = setup();

    findButton("Demos").click();
    findButton("Star").click();
    expect(welcomeDialogProps.openDemos).toHaveBeenCalledOnce();
    expect(welcomeDialogProps.openRepository).toHaveBeenCalledOnce();
  });
});
