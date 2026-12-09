import { RemoteTagSuggestion } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestion";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";

export interface MemoryRemoteTagSuggestionsConfiguration {
  readonly remoteTagSuggestions: readonly RemoteTagSuggestion[];
}

export class MemoryRemoteTagSuggestions implements RemoteTagSuggestions {
  constructor(private readonly configuration: MemoryRemoteTagSuggestionsConfiguration = { remoteTagSuggestions: [] }) { }

  public fetch(prefix: string): Promise<readonly RemoteTagSuggestion[]> {
    return Promise.resolve(this.configuration.remoteTagSuggestions.filter(remoteTagSuggestion => remoteTagSuggestion.tagName.startsWith(prefix)));
  }
}
