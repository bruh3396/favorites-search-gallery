import { Readable } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { removeExtraWhitespace } from "@/core/utils/string/string_utilities";

export interface SearchHistoryConfiguration {
  readonly limit: number;
}

export const DEFAULT_SEARCH_HISTORY_CONFIGURATION: SearchHistoryConfiguration = {
  limit: 25
};

export interface SearchHistoryDependencies {
  submittedQueries: StoredValue<readonly string[]>;
}

export class SearchHistory {
  constructor(
    private readonly configuration: SearchHistoryConfiguration,
    private readonly dependencies: SearchHistoryDependencies
  ) { }

  public get submittedQueries(): Readable<readonly string[]> {
    return this.dependencies.submittedQueries;
  }

  public record(query: string): void {
    const tidiedQuery = removeExtraWhitespace(query);

    if (tidiedQuery === "") {
      return;
    }
    const otherQueries = this.dependencies.submittedQueries.peek().filter(otherQuery => otherQuery !== tidiedQuery);

    this.dependencies.submittedQueries.set([tidiedQuery, ...otherQueries].slice(0, this.configuration.limit));
  }
}
