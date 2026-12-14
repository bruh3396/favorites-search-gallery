import { LIGHTBOX_COMMAND_DEFINITIONS, LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { LightboxMoreMenu, LightboxMoreMenuProps } from "@/core/features/lightbox/desktop/overlay/lightbox_more_menu";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { Signal } from "@/core/utils/reactive/signal";
import { createKeyBindings } from "@/testing/key_bindings";

const LIGHTBOX_COMMANDS = Object.keys(LIGHTBOX_COMMAND_DEFINITIONS) as LightboxCommand[];

interface SetupOptions {
  isZoomed?: boolean;
  canZoom?: boolean;
  isMuted?: boolean;
  canMute?: boolean;
  extraContextMenuItems?: readonly ContextMenuItem[];
}

function setup({ isZoomed = false, canZoom = false, isMuted = false, canMute = false, extraContextMenuItems = [] }: SetupOptions = {}): {
  lightboxMoreMenu: HTMLElement;
  handlers: LightboxMoreMenuProps["handlers"];
  onOpenChange: (isOpen: boolean) => void;
} {
  const handlers = { openPostPage: vi.fn(), download: vi.fn(), openOriginal: vi.fn(), copyId: vi.fn(), toggleZoom: vi.fn(), toggleMute: vi.fn() };
  const onOpenChange = vi.fn();
  const { result: lightboxMoreMenu } = render(document, () => h(LightboxMoreMenu, {
    handlers,
    lightboxKeyBindings: new Signal(createKeyBindings(LIGHTBOX_COMMANDS, { download: ["d", "x"], copyId: ["c"] })),
    lightboxZoom: { isZoomed: new Signal(isZoomed), canZoom: new Signal(canZoom) },
    muted: new Signal(isMuted),
    canMute: new Signal(canMute),
    listExtraItems: () => extraContextMenuItems,
    onOpenChange
  }));

  document.body.append(lightboxMoreMenu);
  return { lightboxMoreMenu, handlers, onOpenChange };
}

function listMenuItems(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("[role^=menuitem]")];
}

function findMenuItem(label: string): HTMLElement {
  return listMenuItems().find(item => item.textContent === label)!;
}

function describeMenuItems(): Array<Array<string | null>> {
  return listMenuItems().map(item => [item.textContent, item.getAttribute("aria-disabled"), item.getAttribute("aria-checked")]);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("LightboxMoreMenu", () => {
  test("keeps the post page and file actions in the more menu, with their shortcuts", () => {
    const { lightboxMoreMenu, handlers } = setup();

    lightboxMoreMenu.click();
    const listed = describeMenuItems();

    listMenuItems()[1].click();
    expect(listed).toEqual([
      ["Post Page", null, null],
      ["DownloadD", null, null],
      ["Original File", null, null],
      ["Copy IDC", null, null],
      ["Zoom", "true", "false"]
    ]);
    expect(handlers.download).toHaveBeenCalledOnce();
  });

  test("copies the ID from Copy ID", () => {
    const { lightboxMoreMenu, handlers } = setup();

    lightboxMoreMenu.click();
    findMenuItem("Copy IDC").click();
    expect(handlers.copyId).toHaveBeenCalledOnce();
  });

  test("enables zoom when it can zoom, and checks it while zoomed", () => {
    const canZoom = setup({ canZoom: true });

    canZoom.lightboxMoreMenu.click();
    const whenCanZoom = describeMenuItems()[4];

    document.body.replaceChildren();
    setup({ isZoomed: true }).lightboxMoreMenu.click();
    expect([whenCanZoom, describeMenuItems()[4]]).toEqual([["Zoom", null, "false"], ["Zoom", null, "true"]]);
  });

  test("lists mute in the more menu only when it can mute", () => {
    const { lightboxMoreMenu } = setup({ canMute: true });

    lightboxMoreMenu.click();
    const mute = listMenuItems().at(-1)!;

    expect([mute.textContent, mute.getAttribute("aria-checked")]).toEqual(["Mute", "false"]);
  });

  test("checks mute while muted", () => {
    const { lightboxMoreMenu } = setup({ isMuted: true, canMute: true });

    lightboxMoreMenu.click();
    const mute = listMenuItems().at(-1)!;

    expect([mute.textContent, mute.getAttribute("aria-checked")]).toEqual(["Mute", "true"]);
  });

  test("lists the extra items as their own group", () => {
    const onChoose = vi.fn();
    const { lightboxMoreMenu } = setup({
      canMute: true, extraContextMenuItems: [{ label: "Reveal", onChoose }, { label: "Find in All", onChoose: vi.fn() }]
    });

    lightboxMoreMenu.click();
    const reveal = findMenuItem("Reveal");
    const findInAll = findMenuItem("Find in All");

    reveal.click();
    expect([reveal.dataset.startsGroup, findInAll.dataset.startsGroup]).toEqual(["true", "false"]);
    expect(onChoose).toHaveBeenCalledOnce();
  });

  test("reports opening and closing", () => {
    const { lightboxMoreMenu, onOpenChange } = setup();

    lightboxMoreMenu.click();
    lightboxMoreMenu.click();
    expect(vi.mocked(onOpenChange).mock.calls).toEqual([[true], [false]]);
  });
});
