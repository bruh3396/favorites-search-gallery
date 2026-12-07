import { buildOrGroup } from "@/core/domain/search/parsers/or_group_builder";

export function buildPostIdQuery(postIds: readonly string[]): string {
  return buildOrGroup(postIds.map(postId => `id:${postId}`));
}
