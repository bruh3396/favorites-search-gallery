import { describe, expect, test } from "vitest";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { describeLightboxPositionGlowColor } from "@/core/app/favorites/lightbox/lightbox_position_glow_color_describer";

describe("describeLightboxPositionGlowColor", () => {
  test.each<TagCategory>(["artist", "character", "copyright", "metadata"])("returns the %s tag color", tagCategory => {
    expect(describeLightboxPositionGlowColor(tagCategory)).toBe(`var(--fsg-color-tag-${tagCategory})`);
  });

  test.each<TagCategory | undefined>([undefined, "general", "unknown"])("returns no color for %s, keeping the default glow", uncoloredTagCategory => {
    expect(describeLightboxPositionGlowColor(uncoloredTagCategory)).toBeUndefined();
  });
});
