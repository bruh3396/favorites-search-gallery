import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";

export interface Suggester {
  suggest(prefix: string): readonly AutocompleteSuggestion[] | Promise<readonly AutocompleteSuggestion[]>;
}
