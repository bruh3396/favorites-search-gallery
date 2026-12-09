import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";
import { RemoteTagSuggestion } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestion";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Suggester } from "@/core/features/autocomplete/suggester";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagSuggester } from "@/core/features/autocomplete/tag_suggester";

export interface RemoteTagSuggesterConfiguration {
  readonly delay: number;
  readonly maxSuggestionCount: number;
}

export interface RemoteTagSuggesterDependencies {
  remoteTagSuggestions: Pick<RemoteTagSuggestions, "fetch">;
  scheduler: Pick<Scheduler, "schedule">;
}

export class RemoteTagSuggester implements Suggester {
  private readonly suggestionsByPrefix = new Map<string, Promise<readonly AutocompleteSuggestion[]>>();
  private cancelWait: () => void;

  constructor(
    private readonly configuration: RemoteTagSuggesterConfiguration,
    private readonly dependencies: RemoteTagSuggesterDependencies
  ) {
    this.cancelWait = (): void => undefined;
  }

  public suggest(prefix: string): readonly AutocompleteSuggestion[] | Promise<readonly AutocompleteSuggestion[]> {
    this.cancelWait();

    if (prefix === "") {
      return [];
    }
    return this.suggestionsByPrefix.get(prefix) ?? new Promise(resolve => {
      const cancel = this.dependencies.scheduler.schedule(() => {
        this.cancelWait = (): void => undefined;
        resolve(this.fetch(prefix));
      }, this.configuration.delay);

      this.cancelWait = (): void => {
        cancel();
        resolve([]);
      };
    });
  }

  private fetch(prefix: string): Promise<readonly AutocompleteSuggestion[]> {
    const suggestions = this.dependencies.remoteTagSuggestions.fetch(prefix).then(remoteTagSuggestions => {
      const findRemoteTagSuggestion = (tagName: string): RemoteTagSuggestion | undefined => {
        return remoteTagSuggestions.find(remoteTagSuggestion => remoteTagSuggestion.tagName === tagName);
      };
      const tagSuggester = new TagSuggester({ maxSuggestionCount: this.configuration.maxSuggestionCount }, {
        getTagsStartingWith: (): string[] => remoteTagSuggestions.map(remoteTagSuggestion => remoteTagSuggestion.tagName),
        countPostsWithTag: (tagName): number => findRemoteTagSuggestion(tagName)?.postCount ?? 0,
        getTagCategory: (tagName): TagCategory | undefined => findRemoteTagSuggestion(tagName)?.tagCategory
      });
      return tagSuggester.suggest(prefix).map(autocompleteSuggestion => ({ ...autocompleteSuggestion, wildcardText: `${autocompleteSuggestion.text}* ` }));
    });

    this.suggestionsByPrefix.set(prefix, suggestions);
    suggestions.catch(() => this.suggestionsByPrefix.delete(prefix));
    return suggestions;
  }
}
