import { RemoteTagSuggestion } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestion";

export interface RemoteTagSuggestions {
  fetch: (prefix: string) => Promise<readonly RemoteTagSuggestion[]>;
}
