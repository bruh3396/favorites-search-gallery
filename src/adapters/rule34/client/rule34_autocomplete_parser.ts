import { RemoteTagSuggestion } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestion";
import { isTagCategory } from "@/core/domain/tag/tag_category";

const POST_COUNT_PATTERN = /\((\d+)\)\s*$/;

export function parseRule34Autocomplete(body: unknown): RemoteTagSuggestion[] {
  return Array.isArray(body) ? body.flatMap(parseEntry) : [];
}

function parseEntry(entry: unknown): RemoteTagSuggestion[] {
  if (typeof entry !== "object" || entry === null || !("value" in entry) || typeof entry.value !== "string") {
    return [];
  }
  const label = "label" in entry && typeof entry.label === "string" ? entry.label : "";
  const postCount = POST_COUNT_PATTERN.exec(label)?.[1];
  const tagCategory = "type" in entry && isTagCategory(entry.type) ? entry.type : undefined;
  const remoteTagSuggestion: RemoteTagSuggestion = {
    tagName: entry.value,
    ...(postCount === undefined ? {} : { postCount: Number(postCount) }),
    ...(tagCategory === undefined ? {} : { tagCategory })
  };
  return [remoteTagSuggestion];
}
