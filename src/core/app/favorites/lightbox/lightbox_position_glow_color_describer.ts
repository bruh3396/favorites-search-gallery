import { TagCategory } from "@/core/domain/tag/tag_category";

export function describeLightboxPositionGlowColor(tagCategory: TagCategory | undefined): string | undefined {
  if (tagCategory === undefined || tagCategory === "general" || tagCategory === "unknown") {
    return undefined;
  }
  return `var(--fsg-color-tag-${tagCategory})`;
}
