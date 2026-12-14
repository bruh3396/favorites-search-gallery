import { Suggestion } from "@/core/ui/components/shared/suggestion_list/suggestion";

export interface AutocompleteSuggestion extends Suggestion {
  readonly wildcardText?: string;
}
