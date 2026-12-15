import { DEFAULT_PAGED_SELECTION_CONFIGURATION, PagedSelection } from "@/core/features/query_expansion/paged_selection";
import { QueryExpansionCandidateRow, QueryExpansionCandidateRowClass } from "@/core/features/query_expansion/query_expansion_candidate_row";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { TAG_CATEGORY_DEFINITIONS, TagCategory } from "@/core/domain/tag/tag_category";
import { Button } from "@/core/ui/components/shared/button/button";
import { Checkbox } from "@/core/ui/components/desktop/checkbox/checkbox";
import { EmptyState } from "@/core/ui/components/desktop/empty_state/empty_state";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { InputChip } from "@/core/ui/components/desktop/input_chip/input_chip";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { ListboxClass } from "@/core/ui/components/shared/listbox/listbox";
import { QueryExpansion } from "@/core/features/query_expansion/query_expansion";
import { QueryExpansionEmptyReason } from "@/core/features/query_expansion/query_expansion_empty_reason";
import { SidePanel } from "@/core/ui/components/desktop/side_panel/side_panel";
import { SidePanelContent } from "@/core/ui/components/desktop/side_panel/side_panel_content";
import { h } from "@/core/ui/h/h";

export const QueryExpansionPanelClass = {
  seedField: "fsg-QueryExpansionPanel-seedField",
  seedTerms: "fsg-QueryExpansionPanel-seedTerms",
  header: "fsg-QueryExpansionPanel-header",
  list: "fsg-QueryExpansionPanel-list",
  more: "fsg-QueryExpansionPanel-more",
  footer: "fsg-QueryExpansionPanel-footer",
  preview: "fsg-QueryExpansionPanel-preview",
  previewHead: "fsg-QueryExpansionPanel-previewHead",
  summary: "fsg-QueryExpansionPanel-summary",
  added: "fsg-QueryExpansionPanel-added",
  query: "fsg-QueryExpansionPanel-query",
  actions: "fsg-QueryExpansionPanel-actions"
} as const;

const MESSAGE_BY_EMPTY_REASON: Readonly<Record<QueryExpansionEmptyReason, (seedTagCategory: TagCategory) => string>> = {
  noMatches: () => "No favorites match these tags",
  tooFew: () => "Too few favorites to compare, add another tag",
  tooBroad: () => "Too broad to compare, try a narrower tag",
  noStandouts: seedTagCategory => `No other ${TAG_CATEGORY_DEFINITIONS[seedTagCategory].label.toLowerCase()} tags stand out`
};

export interface QueryExpansionPanelProps<Doc> {
  title: string;
  queryExpansion: Pick<
    QueryExpansion<Doc>,
    "seedTerms" | "expansionTerms" | "candidates" | "query" | "matchedCount" | "addedCount" | "seedTagCategory" | "emptyReason" |
    "addSeedTerm" | "removeSeedTerm" | "toggleExpansionTerm" | "toggleAllExpansionTerms" | "reseed" | "reset" | "describeCandidate"
  >;
  pageSize?: number;
  createSeedTermInput: (addSeedTerms: (text: string) => void) => HTMLElement;
  createPreview: (previewedDocs: Readable<readonly Doc[]>) => HTMLElement;
  search: (query: string) => void;
  copy: (query: string) => void;
  actionsChild?: HTMLElement;
}

export function QueryExpansionPanel<Doc>({
  title, queryExpansion, pageSize = DEFAULT_PAGED_SELECTION_CONFIGURATION.pageSize, createSeedTermInput, createPreview, search, copy, actionsChild
}: QueryExpansionPanelProps<Doc>): HTMLElement {
  const { seedTerms, expansionTerms, candidates, query, matchedCount, addedCount, seedTagCategory, emptyReason } = queryExpansion;
  const pagedSelection = new PagedSelection<string>({ pageSize }, { items: candidates });
  const { shownItems: shownCandidates, selectedItem: selectedCandidate } = pagedSelection;
  const selectedQueryExpansionCandidate = computed(() => {
    const currentSelectedCandidate = selectedCandidate.value;
    return currentSelectedCandidate === undefined ? undefined : queryExpansion.describeCandidate(currentSelectedCandidate);
  });
  const previewedDocs = computed(() => selectedQueryExpansionCandidate.value?.addedDocs ?? []);
  const isUnseeded = computed(() => seedTerms.value.length === 0);

  function renderSeedField(): HTMLElement {
    const seedTermChips = <div className={QueryExpansionPanelClass.seedTerms} /> as HTMLElement;
    const renderedSeedTerms = new KeyedList<string>({
      getKey: (term): string => term,
      create: (term): HTMLElement => (
        <InputChip label={term} remove={() => queryExpansion.removeSeedTerm(term)} />
      ) as HTMLElement
    });

    effect(() => seedTermChips.replaceChildren(...renderedSeedTerms.reconcile(seedTerms.value)));
    return (
      <div className={QueryExpansionPanelClass.seedField}>
        {createSeedTermInput(text => text.split(/\s+/).filter(term => term !== "").forEach(term => queryExpansion.addSeedTerm(term)))}
        {seedTermChips}
      </div>
    ) as HTMLElement;
  }

  function renderHeader(): HTMLElement {
    return (
      <div className={QueryExpansionPanelClass.header}>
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
    const list = <div className={`${ListboxClass.root} ${QueryExpansionPanelClass.list}`} role="listbox" aria-label={title} tabIndex={0} /> as HTMLElement;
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
          className={QueryExpansionPanelClass.more}
          label={computed(() => `Show ${pagedSelection.nextPageCount.value} More`)}
          onClick={() => pagedSelection.showMore()}
        />
      </div> as HTMLElement,
      <div hidden={computed(() => candidates.value.length > 0)}>
        <EmptyState message={computed(() => {
          const currentEmptyReason = emptyReason.value;
          return currentEmptyReason === undefined ? "" : MESSAGE_BY_EMPTY_REASON[currentEmptyReason](seedTagCategory.value);
        })} />
      </div> as HTMLElement
    ];
  }

  function renderPreview(): HTMLElement {
    return (
      <div className={QueryExpansionPanelClass.preview}>
        <div className={QueryExpansionPanelClass.previewHead}>
          <span className={QueryExpansionCandidateRowClass.term} data-tag-category={computed(() => selectedQueryExpansionCandidate.value?.category ?? null)}>
            {computed(() => selectedCandidate.value ?? "")}
          </span>
          <span className={QueryExpansionPanelClass.added}>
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
        className={QueryExpansionPanelClass.summary}
        title={computed(() => `The query matches ${matchedCount.value.toLocaleString()} posts, ${addedCount.value.toLocaleString()} more than the seed terms`)}
      >
        <span>{computed(() => matchedCount.value.toLocaleString())}</span>
        <span className={QueryExpansionPanelClass.added}>{computed(() => (addedCount.value > 0 ? `+${addedCount.value.toLocaleString()}` : ""))}</span>
      </div> as HTMLElement,
      <div className={QueryExpansionPanelClass.query}>{query}</div> as HTMLElement,
      <div className={QueryExpansionPanelClass.actions}>
        <IconButton
          icon="arrowUpLeft"
          label="Add Checked Tags"
          disabled={computed(() => expansionTerms.value.size === 0)}
          onClick={() => queryExpansion.reseed()}
        />
        <Button label="Copy" disabled={isQueryEmpty} onClick={() => copy(query.peek())} />
        {actionsChild}
        <Button label="Search" emphasis="filled" disabled={isQueryEmpty} onClick={() => search(query.peek())} />
      </div> as HTMLElement
    ];
  }
  return (
    <SidePanel
      title={title}
      actions={[{ label: "Reset", icon: "rotateCcw", disabled: isUnseeded, onClick: () => queryExpansion.reset() }]}
      searchChild={renderSeedField()}
    >
      <div hidden={isUnseeded}>
        <SidePanelContent
          subheaderChild={renderHeader()}
          footerChild={
            <div className={QueryExpansionPanelClass.footer}>
              {renderPreview()}
              {renderSummary()}
            </div>
          }
        >
          {renderCandidateList()}
        </SidePanelContent>
      </div>
      <div hidden={computed(() => !isUnseeded.value)}>
        <EmptyState message={new Signal("Add a tag to find related tags")} />
      </div>
    </SidePanel>
  );
}
