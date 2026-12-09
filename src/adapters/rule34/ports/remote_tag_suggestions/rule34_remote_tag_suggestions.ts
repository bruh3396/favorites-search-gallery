import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";
import { RemoteTagSuggestion } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestion";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { Rule34Fetch } from "@/adapters/rule34/client/rule34_fetch";
import { parseRule34Autocomplete } from "@/adapters/rule34/client/rule34_autocomplete_parser";

export interface Rule34RemoteTagSuggestionsDependencies {
  fetch: Rule34Fetch;
}

export class Rule34RemoteTagSuggestions implements RemoteTagSuggestions {
  constructor(private readonly dependencies: Rule34RemoteTagSuggestionsDependencies) { }

  public async fetch(prefix: string): Promise<readonly RemoteTagSuggestion[]> {
    const response = await this.dependencies.fetch(RULE34_URLS.autocomplete(prefix));
    return parseRule34Autocomplete(await response.json());
  }
}
