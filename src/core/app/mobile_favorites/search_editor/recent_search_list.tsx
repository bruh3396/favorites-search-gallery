import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { SearchBoxMirror } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const RecentSearchListClass = {
  root: "fsg-RecentSearchList",
  row: "fsg-RecentSearchList-row",
  choice: "fsg-RecentSearchList-choice",
  icon: "fsg-RecentSearchList-icon",
  text: "fsg-RecentSearchList-text"
} as const;

export interface RecentSearchListProps {
  queries: Readable<readonly string[]>;
  getTextSpans: (query: string) => readonly SearchBoxTextSpan[];
  search: (query: string) => void;
  fill: (query: string) => void;
}

export function RecentSearchList({ queries, getTextSpans, search, fill }: RecentSearchListProps): HTMLElement {
  const renderedQueries = new KeyedList<string>({
    getKey: (query): string => query,
    create: (query): HTMLElement => (
      <li className={RecentSearchListClass.row}>
        <button type="button" className={RecentSearchListClass.choice} aria-label={query} onClick={() => search(query)}>
          {createIcon("history", RecentSearchListClass.icon)}
          <span className={RecentSearchListClass.text}>
            <SearchBoxMirror text={computed(() => query)} textSpans={computed(() => getTextSpans(query))} />
          </span>
        </button>
        <IconButton icon="arrowUpLeft" label="Edit Before Searching" onClick={() => fill(query)} />
      </li>
    )
  });
  const root = <ul className={RecentSearchListClass.root} onPointerdown={event => event.preventDefault()} />;

  effect(() => root.replaceChildren(...renderedQueries.reconcile(queries.value)));
  return root;
}
