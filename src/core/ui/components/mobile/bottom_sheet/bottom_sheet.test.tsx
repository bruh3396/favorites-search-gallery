import { BottomSheet, BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { Mock, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BOTTOM_SHEET_CSS from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet.css?inline";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const SHEET_HEIGHT = 600;

interface Setup {
  root: HTMLElement;
  sheet: HTMLElement;
  open: Signal<boolean>;
  scheduler: MemoryScheduler;
  close: Mock<() => void>;
  dispose: () => void;
}

function setup({ title }: { title?: string } = {}): Setup {
  const open = new Signal(true);
  const scheduler = new MemoryScheduler();
  const close = vi.fn();
  const { result: root, dispose } = render(document, () => (
    <BottomSheet label="Search Options" title={title} material="glass" open={open} close={close} scheduler={scheduler}>
      <button type="button">Shuffle</button>
    </BottomSheet>
  ));
  const sheet = root.querySelector<HTMLElement>("section")!;

  Object.defineProperty(sheet, "offsetHeight", { value: SHEET_HEIGHT });
  sheet.setPointerCapture = vi.fn();
  document.body.replaceChildren(root);
  return { root, sheet, open, scheduler, close, dispose };
}

function drag(target: Element, clientYs: readonly number[]): void {
  const [startY, ...moveYs] = clientYs;
  const pointer = (type: string, clientY: number): PointerEvent => new PointerEvent(type, { pointerId: 1, isPrimary: true, clientY, bubbles: true });

  target.dispatchEvent(pointer("pointerdown", startY));

  for (const clientY of moveYs) {
    target.dispatchEvent(pointer("pointermove", clientY));
  }
  target.dispatchEvent(pointer("pointerup", clientYs.at(-1)!));
}

describe("BottomSheet", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(BottomSheetClass, BOTTOM_SHEET_CSS);
  });

  test("names itself, shows its title and content, and keeps its controls out of reach while closed", () => {
    const { sheet, open } = setup({ title: "Theme" });
    const wasInert = sheet.inert;

    open.value = false;
    expect([sheet.getAttribute("aria-label"), sheet.textContent, wasInert, sheet.inert]).toEqual(["Search Options", "ThemeShuffle", false, true]);
  });

  test("follows a label and title that change", () => {
    const label = new Signal("Theme");
    const { result: root } = render(document, () => (
      <BottomSheet label={label} title={label} material="solid" open={new Signal(true)} close={vi.fn()} scheduler={new MemoryScheduler()} />
    ));
    const sheet = root.querySelector("section")!;

    label.value = "Layout";
    expect([sheet.getAttribute("aria-label"), sheet.textContent]).toEqual(["Layout", "Layout"]);
  });

  test("sets its material for its styles", () => {
    expect(setup().sheet.dataset.material).toBe("glass");
  });

  test("asks to close when the scrim is tapped", () => {
    const { root, close } = setup();

    root.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect(close).toHaveBeenCalledOnce();
  });

  test("follows a drag down its top strip, writing once per frame", () => {
    const { sheet, scheduler } = setup();

    sheet.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientY: 10, bubbles: true }));
    sheet.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientY: 40, bubbles: true }));
    sheet.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientY: 70, bubbles: true }));
    const beforeFrame = sheet.style.transform;

    scheduler.runFrame();
    expect([beforeFrame, sheet.style.transform]).toEqual(["", "translateY(60px)"]);
  });

  test.each([
    { endY: 140, isClosed: true },
    { endY: 100, isClosed: false }
  ])("settles a drag to $endY by whether it passed the close distance", ({ endY, isClosed }) => {
    const { sheet, close } = setup();

    drag(sheet, [10, endY]);
    expect([close.mock.calls.length, sheet.style.transform]).toEqual([isClosed ? 1 : 0, ""]);
  });

  test("ignores a drag starting in its content", () => {
    const { sheet, close } = setup();

    drag(sheet.querySelector("button")!, [10, 400]);
    expect(close).not.toHaveBeenCalled();
  });

  test("cancels a pending frame once disposed", () => {
    const { sheet, scheduler, dispose } = setup();

    sheet.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientY: 10, bubbles: true }));
    sheet.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientY: 70, bubbles: true }));
    dispose();
    scheduler.runFrame();
    expect(sheet.style.transform).toBe("");
  });
});
