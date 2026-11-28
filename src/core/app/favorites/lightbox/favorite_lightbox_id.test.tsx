import { FavoriteLightboxId, FavoriteLightboxIdClass } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { Mock, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FAVORITE_LIGHTBOX_ID_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_id.css?inline";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postId: Signal<string | undefined>;
  clipboard: MemoryClipboard;
  onCopy: Mock<(postId: string) => void>;
  button: HTMLButtonElement;
}

function setup(initial: string | undefined): Setup {
  const postId = new Signal<string | undefined>(initial);
  const clipboard = new MemoryClipboard();
  const onCopy = vi.fn<(postId: string) => void>();
  const { result: heading } = render(document, () => <FavoriteLightboxId postId={postId} clipboard={clipboard} onCopy={onCopy} /> as HTMLElement);
  return { postId, clipboard, onCopy, button: heading.querySelector("button")! };
}

describe("FavoriteLightboxId", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FavoriteLightboxIdClass, FAVORITE_LIGHTBOX_ID_CSS);
  });

  test("shows the id and follows it", () => {
    const { postId, button } = setup("12");

    expect(button.textContent).toBe("12");
    postId.value = "34";
    expect(button.textContent).toBe("34");
  });

  test("copies the id and reports it once copied", async() => {
    const { clipboard, onCopy, button } = setup("12");

    button.click();
    expect(onCopy).not.toHaveBeenCalled();
    await flushMicrotasks();
    expect(clipboard.text).toBe("12");
    expect(onCopy).toHaveBeenCalledExactlyOnceWith("12");
  });

  test("reports nothing when the copy fails", async() => {
    const { clipboard, onCopy, button } = setup("12");

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(clipboard, "write").mockRejectedValueOnce(new Error("denied"));
    button.click();
    await flushMicrotasks();
    expect(onCopy).not.toHaveBeenCalled();
  });

  test("copies nothing without an id", async() => {
    const { clipboard, onCopy, button } = setup(undefined);

    button.click();
    await flushMicrotasks();
    expect([button.textContent, clipboard.text, onCopy.mock.calls.length]).toEqual(["", "", 0]);
  });
});
