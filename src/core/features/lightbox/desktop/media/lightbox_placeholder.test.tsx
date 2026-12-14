import { LightboxPlaceholder, LightboxPlaceholderClass } from "@/core/features/lightbox/desktop/media/lightbox_placeholder";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import PLACEHOLDER_CSS from "@/core/features/lightbox/desktop/media/lightbox_placeholder.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("LightboxPlaceholder", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(LightboxPlaceholderClass, PLACEHOLDER_CSS);
  });

  test("shows the given source and hides while there is none", () => {
    const src = new Signal<string | undefined>(undefined);
    const { result: image } = render(document, () => <LightboxPlaceholder src={src} />);

    expect([image.hidden, image.getAttribute("src")]).toEqual([true, ""]);
    src.value = "https://example.com/thumb.jpg";
    expect([image.hidden, image.getAttribute("src")]).toEqual([false, "https://example.com/thumb.jpg"]);
  });

  test("hides from assistive technology as a decoration", () => {
    const { result: image } = render(document, () => <LightboxPlaceholder src={new Signal<string | undefined>(undefined)} />);

    expect(image.getAttribute("alt")).toBe("");
  });
});
