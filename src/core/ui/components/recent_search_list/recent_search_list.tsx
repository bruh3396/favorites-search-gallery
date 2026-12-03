import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { ListboxClass } from "@/core/ui/components/listbox/listbox";
import { SearchBoxMirror } from "@/core/ui/components/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { createIcon } from "@/core/ui/components/icon/icon";
import { h } from "@/core/ui/h/h";

export const RecentSearchListClass = {
  root: "fsg-RecentSearchList",
  row: "fsg-RecentSearchList-row",
  choice: "fsg-RecentSearchList-choice",
  icon: "fsg-RecentSearchList-icon",
  text: "fsg-RecentSearchList-text",
  fill: "fsg-RecentSearchList-fill"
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
      <li className={`${ListboxClass.option} ${RecentSearchListClass.row}`}>
        <button type="button" className={RecentSearchListClass.choice} aria-label={query} onClick={() => search(query)}>
          {createIcon("history", RecentSearchListClass.icon)}
          <SearchBoxMirror
            className={RecentSearchListClass.text}
            text={computed(() => query)}
            textSpans={computed(() => getTextSpans(query))}
          />
        </button>
        <IconButton className={RecentSearchListClass.fill} icon="arrowUpLeft" label="Edit Before Searching" onClick={() => fill(query)} />
      </li>
    )
  });
  const root = (
    <ul className={`${ListboxClass.root} ${RecentSearchListClass.root}`} data-size="large" onPointerdown={event => event.preventDefault()} />
  );

  effect(() => root.replaceChildren(...renderedQueries.reconcile(queries.value)));
  return root;
}
