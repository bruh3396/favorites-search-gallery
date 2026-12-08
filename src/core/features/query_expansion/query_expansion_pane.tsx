import { DEFAULT_PAGED_SELECTION_CONFIGURATION, PagedSelection } from "@/core/features/query_expansion/paged_selection";
import { QueryExpansionCandidateRow, QueryExpansionCandidateRowClass } from "@/core/features/query_expansion/query_expansion_candidate_row";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/button/button";
import { Checkbox } from "@/core/ui/components/checkbox/checkbox";
import { EmptyState } from "@/core/ui/components/empty_state/empty_state";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { InputChip } from "@/core/ui/components/input_chip/input_chip";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { ListboxClass } from "@/core/ui/components/listbox/listbox";
import { QueryExpansion } from "@/core/features/query_expansion/query_expansion";
import { ViewPane } from "@/core/ui/components/view_pane/view_pane";
import { h } from "@/core/ui/h/h";

export const QueryExpansionPaneClass = {
  seedField: "fsg-QueryExpansionPane-seedField",
  seedTerms: "fsg-QueryExpansionPane-seedTerms",
  header: "fsg-QueryExpansionPane-header",
  list: "fsg-QueryExpansionPane-list",
  more: "fsg-QueryExpansionPane-more",
  footer: "fsg-QueryExpansionPane-footer",
  preview: "fsg-QueryExpansionPane-preview",
  previewHead: "fsg-QueryExpansionPane-previewHead",
  summary: "fsg-QueryExpansionPane-summary",
  added: "fsg-QueryExpansionPane-added",
  query: "fsg-QueryExpansionPane-query",
  actions: "fsg-QueryExpansionPane-actions"
} as const;

export interface QueryExpansionPaneProps<Doc> {
  title: string;
  queryExpansion: Pick<
    QueryExpansion<Doc>,
    "seedTerms" | "expansionTerms" | "candidates" | "query" | "matchedCount" | "addedCount" |
    "addSeedTerm" | "removeSeedTerm" | "toggleExpansionTerm" | "toggleAllExpansionTerms" | "reseed" | "describeCandidate"
  >;
  pageSize?: number;
  createSeedTermInput: (addSeedTerm: (term: string) => void) => HTMLElement;
  createPreview: (previewedDocs: Readable<readonly Doc[]>) => HTMLElement;
  search: (query: string) => void;
  actionsChild?: HTMLElement;
}

export function QueryExpansionPane<Doc>({
  title, queryExpansion, pageSize = DEFAULT_PAGED_SELECTION_CONFIGURATION.pageSize, createSeedTermInput, createPreview, search, actionsChild
}: QueryExpansionPaneProps<Doc>): HTMLElement {
  const { seedTerms, expansionTerms, candidates, query, matchedCount, addedCount } = queryExpansion;
  const pagedSelection = new PagedSelection<string>({ pageSize }, { items: candidates });
  const { shownItems: shownCandidates, selectedItem: selectedCandidate } = pagedSelection;
  const selectedQueryExpansionCandidate = computed(() => {
    const currentSelectedCandidate = selectedCandidate.value;
    return currentSelectedCandidate === undefined ? undefined : queryExpansion.describeCandidate(currentSelectedCandidate);
  });
  const previewedDocs = computed(() => selectedQueryExpansionCandidate.value?.addedDocs ?? []);

  function renderSeedField(): HTMLElement {
    const seedTermChips = <div className={QueryExpansionPaneClass.seedTerms} /> as HTMLElement;
    const renderedSeedTerms = new KeyedList<string>({
      getKey: (term): string => term,
      create: (term): HTMLElement => (
        <InputChip label={term} remove={() => queryExpansion.removeSeedTerm(term)} />
      ) as HTMLElement
    });

    effect(() => seedTermChips.replaceChildren(...renderedSeedTerms.reconcile(seedTerms.value)));
    return (
      <div className={QueryExpansionPaneClass.seedField}>
        {seedTermChips}
        {createSeedTermInput(term => queryExpansion.addSeedTerm(term))}
      </div>
    ) as HTMLElement;
  }

  function renderHeader(): HTMLElement {
    return (
      <div className={QueryExpansionPaneClass.header}>
        <Checkbox
          label="Shown Tags"
          value={computed(() => expansionTerms.value.size > 0)}
          mixed={computed(() => expansionTerms.value.size > 0 && !shownCandidates.value.every(term => expansionTerms.value.has(term)))}
          onValueChange={() => queryExpansion.toggleAllExpansionTerms(shownCandidates.peek())}
        />
        <span>Tag</span>
        <span>Adds</span>
      </div>
    ) as HTMLElement;
  }

  function renderCandidateList(): HTMLElement[] {
    const list = <div className={`${ListboxClass.root} ${QueryExpansionPaneClass.list}`} role="listbox" aria-label={title} tabIndex={0} /> as HTMLElement;
    const renderedCandidates = new KeyedList<string>({
      getKey: (term): string => term,
      create: (term): HTMLElement => (
        <QueryExpansionCandidateRow
          queryExpansionCandidate={computed(() => queryExpansion.describeCandidate(term))}
          selected={computed(() => selectedCandidate.value === term)}
          select={() => pagedSelection.select(term)}
          toggleExpansionTerm={() => queryExpansion.toggleExpansionTerm(term)}
        />
      ) as HTMLElement
    });
    const onKeydown = (event: KeyboardEvent): void => {
      const currentSelectedCandidate = selectedCandidate.peek();

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        pagedSelection.selectRelative(event.key === "ArrowDown" ? 1 : -1);
        const nextSelectedCandidate = selectedCandidate.peek();

        if (nextSelectedCandidate !== undefined) {
          renderedCandidates.get(nextSelectedCandidate)?.scrollIntoView?.({ block: "nearest" });
        }
      } else if (event.key === " " && currentSelectedCandidate !== undefined) {
        queryExpansion.toggleExpansionTerm(currentSelectedCandidate);
      } else {
        return;
      }
      event.preventDefault();
    };

    list.addEventListener("keydown", onKeydown);
    const rowElements = computed(() => renderedCandidates.reconcile(shownCandidates.value));

    effect(() => list.replaceChildren(...rowElements.value));
    effect(() => {
      list.ariaActiveDescendantElement = rowElements.value[shownCandidates.value.indexOf(selectedCandidate.value ?? "")] ?? null;
    });
    return [
      list,
      <div hidden={computed(() => pagedSelection.nextPageCount.value === 0)}>
        <Button
          className={QueryExpansionPaneClass.more}
          label={computed(() => `Show ${pagedSelection.nextPageCount.value} More`)}
          onClick={() => pagedSelection.showMore()}
        />
      </div> as HTMLElement,
      <div hidden={computed(() => candidates.value.length > 0)}>
        <EmptyState message={computed(() => (seedTerms.value.length === 0 ? "Add a tag to find similar tags" : "No similar tags"))} />
      </div> as HTMLElement
    ];
  }

  function renderPreview(): HTMLElement {
    return (
      <div className={QueryExpansionPaneClass.preview}>
        <div className={QueryExpansionPaneClass.previewHead}>
          <span className={QueryExpansionCandidateRowClass.term} data-tag-category={computed(() => selectedQueryExpansionCandidate.value?.category ?? null)}>
            {computed(() => selectedCandidate.value ?? "")}
          </span>
          <span className={QueryExpansionPaneClass.added}>
            {computed(() => (selectedQueryExpansionCandidate.value === undefined ? "" : `+${previewedDocs.value.length.toLocaleString()}`))}
          </span>
        </div>
        {createPreview(previewedDocs)}
      </div>
    ) as HTMLElement;
  }

  function renderSummary(): HTMLElement[] {
    const isQueryEmpty = computed(() => query.value === "");
    return [
      <div
        className={QueryExpansionPaneClass.summary}
        title={computed(() => `The query matches ${matchedCount.value.toLocaleString()} posts, ${addedCount.value.toLocaleString()} more than the seed terms`)}
      >
        <span>{computed(() => matchedCount.value.toLocaleString())}</span>
        <span className={QueryExpansionPaneClass.added}>{computed(() => (addedCount.value > 0 ? `+${addedCount.value.toLocaleString()}` : ""))}</span>
      </div> as HTMLElement,
      <div className={QueryExpansionPaneClass.query}>{query}</div> as HTMLElement,
      <div className={QueryExpansionPaneClass.actions}>
        <IconButton
          icon="rotateCcw"
          label="Find More Like These"
          disabled={computed(() => expansionTerms.value.size === 0)}
          onClick={() => queryExpansion.reseed()}
        />
        <Button label="Search" emphasis="filled" disabled={isQueryEmpty} onClick={() => search(query.peek())} />
        {actionsChild}
      </div> as HTMLElement
    ];
  }
  return (
    <ViewPane
      title={title}
      searchChild={renderSeedField()}
      subheaderChild={renderHeader()}
      footerChild={
        <div className={QueryExpansionPaneClass.footer}>
          {renderPreview()}
          {renderSummary()}
        </div>
      }
    >
      {renderCandidateList()}
    </ViewPane>
  );
}
