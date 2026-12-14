import { WelcomeDialog, WelcomeDialogClass, WelcomeDialogProps } from "@/core/app/shared/welcome/welcome_dialog";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import WELCOME_DIALOG_CSS from "@/core/app/shared/welcome/welcome_dialog.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(): {
  dialog: HTMLDialogElement;
  isOpen: Signal<boolean>;
  welcomeDialogProps: WelcomeDialogProps;
  findButton: (name: string) => HTMLButtonElement;
  readLabels: () => string[];
} {
  const isOpen = new Signal(false);
  const welcomeDialogProps: WelcomeDialogProps = {
    isOpen,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [{ icon: "layers", label: "Tabs" }, { icon: "tag", label: "Expansion" }],
    openDemos: vi.fn(),
    openRepository: vi.fn(),
    onClose: vi.fn()
  };
  const { result: dialog } = render(document, () => <WelcomeDialog {...welcomeDialogProps} /> as HTMLDialogElement);

  document.body.append(dialog);
  return {
    dialog,
    isOpen,
    welcomeDialogProps,
    findButton: name => [...dialog.querySelectorAll("button")].find(button => button.textContent?.trim() === name)!,
    readLabels: () => [...dialog.querySelectorAll(`.${WelcomeDialogClass.label}`)].map(label => label.textContent ?? "")
  };
}

describe("WelcomeDialog", () => {
  afterEach(() => {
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

  test("titles itself with the version", () => {
    expect(setup().dialog.getAttribute("aria-label")).toBe("Favorites Search Gallery 2.0");
  });

  test("lists the main feature, then the features, in order", () => {
    expect(setup().readLabels()).toEqual(["Gallery Search", "Tabs", "Expansion"]);
  });

  test("marks only the main feature, for styling", () => {
    const { dialog } = setup();
    const features = [...dialog.querySelectorAll(`.${WelcomeDialogClass.feature}`)];

    expect(features.map(feature => feature.hasAttribute("data-main"))).toEqual([true, false, false]);
  });

  test("reports closing through Got It", () => {
    const { isOpen, findButton, welcomeDialogProps } = setup();

    isOpen.value = true;
    findButton("Got It").click();
    expect(welcomeDialogProps.onClose).toHaveBeenCalledOnce();
  });

  test("reports closing through the close button", () => {
    const { dialog, isOpen, welcomeDialogProps } = setup();

    isOpen.value = true;
    dialog.querySelector<HTMLButtonElement>("button[aria-label='Close']")!.click();
    expect([dialog.open, vi.mocked(welcomeDialogProps.onClose).mock.calls.length]).toEqual([false, 1]);
  });

  test("opens the demos and the repository", () => {
    const { findButton, welcomeDialogProps } = setup();

    findButton("Demos").click();
    findButton("Star").click();
    expect(welcomeDialogProps.openDemos).toHaveBeenCalledOnce();
    expect(welcomeDialogProps.openRepository).toHaveBeenCalledOnce();
  });
});
