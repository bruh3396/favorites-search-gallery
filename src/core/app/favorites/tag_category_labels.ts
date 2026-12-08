import { TagCategory } from "@/core/domain/tag/tag_category";

export const TAG_CATEGORY_LABELS: Readonly<Record<TagCategory, string>> = {
  general: "General",
  artist: "Artist",
  unknown: "Unknown",
  copyright: "Copyright",
  character: "Character",
  metadata: "Metadata"
};
