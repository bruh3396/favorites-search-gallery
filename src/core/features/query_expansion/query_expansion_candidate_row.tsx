import { Readable, computed } from "@/core/utils/reactive/signal";
import { Checkbox } from "@/core/ui/components/desktop/checkbox/checkbox";
import { ListboxClass } from "@/core/ui/components/shared/listbox/listbox";
import { QueryExpansionCandidate } from "@/core/features/query_expansion/query_expansion_candidate";
import { h } from "@/core/ui/h/h";

export const QueryExpansionCandidateRowClass = {
  root: "fsg-QueryExpansionCandidateRow",
  term: "fsg-QueryExpansionCandidateRow-term",
  added: "fsg-QueryExpansionCandidateRow-added"
} as const;

export interface QueryExpansionCandidateRowProps {
  queryExpansionCandidate: Readable<QueryExpansionCandidate<unknown>>;
  selected: Readable<boolean>;
  select: () => void;
  toggleExpansionTerm: () => void;
}

export function QueryExpansionCandidateRow({
  queryExpansionCandidate, selected, select, toggleExpansionTerm
}: QueryExpansionCandidateRowProps): HTMLElement {
  const { term, category } = queryExpansionCandidate.peek();
  const checkbox = (
    <Checkbox
      label={term}
      value={computed(() => queryExpansionCandidate.value.isExpansionTerm)}
      onValueChange={toggleExpansionTerm}
    />
  ) as HTMLElement;
  const selectUnlessChecking = (event: MouseEvent): void => {
    if (!(event.target instanceof Node && checkbox.contains(event.target))) {
      select();
    }
  };
  return (
    <div
      className={`${ListboxClass.option} ${QueryExpansionCandidateRowClass.root}`}
      role="option"
      aria-selected={computed(() => String(selected.value))}
      onClick={selectUnlessChecking}
    >
      {checkbox}
      <span className={QueryExpansionCandidateRowClass.term} data-tag-category={category}>{term}</span>
      <span className={QueryExpansionCandidateRowClass.added}>
        {computed(() => `+${queryExpansionCandidate.value.addedDocs.length.toLocaleString()}`)}
      </span>
    </div>
  );
}
