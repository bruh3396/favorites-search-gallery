import { MobileWelcome, MobileWelcomeClass, MobileWelcomeProps } from "@/core/app/shared/welcome/mobile_welcome";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_WELCOME_CSS from "@/core/app/shared/welcome/mobile_welcome.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(): {
  root: HTMLElement;
  open: Signal<boolean>;
  mobileWelcomeProps: MobileWelcomeProps;
  findButton: (name: string) => HTMLButtonElement;
} {
  const open = new Signal(false);
  const mobileWelcomeProps: MobileWelcomeProps = {
    open,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [{ icon: "history", label: "Saved Searches" }, { icon: "download", label: "Bulk Download" }],
    openDemos: vi.fn(),
    openRepository: vi.fn(),
    close: vi.fn()
  };
  const { result: root } = render(document, () => <MobileWelcome {...mobileWelcomeProps} />);

  document.body.append(root);
  return {
    root,
    open,
    mobileWelcomeProps,
    findButton: name => [...root.querySelectorAll("button")].find(button => button.textContent?.trim() === name)!
  };
}

describe("MobileWelcome", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  test("styles every class it lists", () => {
    expectClassesStyled(MobileWelcomeClass, MOBILE_WELCOME_CSS);
  });

  test("titles itself with the version", () => {
    expect(setup().root.querySelector("h2")!.textContent).toBe("Favorites Search Gallery2.0");
  });

  test("lists the main feature, then the features, in order", () => {
    const { root } = setup();

    expect([...root.querySelectorAll(`.${MobileWelcomeClass.label}`)].map(label => label.textContent))
      .toEqual(["Gallery Search", "Saved Searches", "Bulk Download"]);
  });

  test("marks only the main feature, for styling", () => {
    const { root } = setup();
    const features = [...root.querySelectorAll(`.${MobileWelcomeClass.feature}`)];

    expect(features.map(feature => feature.hasAttribute("data-main"))).toEqual([true, false, false]);
  });

  test("marks itself open while open, for its entrance animation", () => {
    const { root, open } = setup();
    const wasOpen = root.hasAttribute("data-open");

    open.value = true;
    expect([wasOpen, root.hasAttribute("data-open")]).toEqual([false, true]);
  });

  test("asks to close through Got It", () => {
    const { findButton, mobileWelcomeProps } = setup();

    findButton("Got It").click();
    expect(mobileWelcomeProps.close).toHaveBeenCalledOnce();
  });

  test("opens the demos and the repository", () => {
    const { findButton, mobileWelcomeProps } = setup();

    findButton("Demos").click();
    findButton("Star").click();
    expect([vi.mocked(mobileWelcomeProps.openDemos).mock.calls.length, vi.mocked(mobileWelcomeProps.openRepository).mock.calls.length]).toEqual([1, 1]);
  });
});
