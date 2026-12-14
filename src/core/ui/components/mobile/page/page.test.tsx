import { Page, PageClass } from "@/core/ui/components/mobile/page/page";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import PAGE_CSS from "@/core/ui/components/mobile/page/page.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  page: HTMLElement;
  scroller: HTMLElement;
  open: Signal<boolean>;
  close: ReturnType<typeof vi.fn<() => void>>;
}

function setup(): Setup {
  const open = new Signal(true);
  const close = vi.fn<() => void>();
  const { result: page, dispose } = render(document, () => (
    <Page title="Help" open={open} close={close}>
      <button type="button">Search Syntax</button>
    </Page>
  ));

  document.body.append(page);
  onTestFinished(() => {
    dispose();
    page.remove();
  });
  return { page, scroller: page.querySelector<HTMLElement>(`.${PageClass.scroller}`)!, open, close };
}

function scrollTo(scroller: HTMLElement, scrollTop: number): void {
  scroller.scrollTop = scrollTop;
  scroller.dispatchEvent(new Event("scroll"));
}

describe("Page", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(PageClass, PAGE_CSS);
  });

  test("names itself and shows its title above its content", () => {
    const { page, scroller } = setup();

    expect([page.getAttribute("aria-label"), scroller.textContent]).toEqual(["Help", "HelpSearch Syntax"]);
  });

  test("asks to close when Back is tapped", () => {
    const { page, close } = setup();

    page.querySelector<HTMLElement>("[aria-label='Back']")!.click();
    expect(close).toHaveBeenCalledOnce();
  });

  test("keeps its controls out of reach and hidden while closed", () => {
    const { page, open } = setup();

    open.value = false;
    expect([page.getAttribute("aria-hidden"), [...page.querySelectorAll("button")].every(button => button.closest("[inert]") !== null)])
      .toEqual(["true", true]);
  });

  test("sets its open state for its slide", () => {
    const { page, open } = setup();
    const openState = page.dataset.open;

    open.value = false;
    expect([openState, page.dataset.open]).toEqual(["", undefined]);
  });

  test.each([
    { scrollTop: 0, fade: "0" },
    { scrollTop: 20, fade: "0.5" },
    { scrollTop: 400, fade: "1" }
  ])("fades its content under Back by $fade once scrolled $scrollTop", ({ scrollTop, fade }) => {
    const { scroller } = setup();

    scrollTo(scroller, scrollTop);
    expect(scroller.style.getPropertyValue("--fsg-Page-fade")).toBe(fade);
  });

  test("opens scrolled to the top", () => {
    const { scroller, open } = setup();

    open.value = false;
    scrollTo(scroller, 300);
    open.value = true;
    expect([scroller.scrollTop, scroller.style.getPropertyValue("--fsg-Page-fade")]).toEqual([0, "0"]);
  });
});
