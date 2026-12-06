import { Tagged } from "@/core/domain/tag/tagged";

export function createTagged(tags: string[]): Tagged {
  return { tags: new Set(tags) };
}
