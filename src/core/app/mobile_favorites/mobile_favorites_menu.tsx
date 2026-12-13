import { Child, h } from "@/core/ui/h/h";
import { Icon, createIcon } from "@/core/ui/components/icon/icon";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { SearchBoxMirror } from "@/core/ui/components/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { SearchField } from "@/core/ui/components/search_field/search_field";

export const MobileFavoritesMenuClass = {
  root: "fsg-MobileFavoritesMenu",
  brand: "fsg-MobileFavoritesMenu-brand",
  logo: "fsg-MobileFavoritesMenu-logo",
  version: "fsg-MobileFavoritesMenu-version",
  navigation: "fsg-MobileFavoritesMenu-navigation",
  card: "fsg-MobileFavoritesMenu-card",
  link: "fsg-MobileFavoritesMenu-link",
  linkIcon: "fsg-MobileFavoritesMenu-linkIcon",
  divider: "fsg-MobileFavoritesMenu-divider",
  searchList: "fsg-MobileFavoritesMenu-searchList",
  search: "fsg-MobileFavoritesMenu-search",
  placeholder: "fsg-MobileFavoritesMenu-placeholder",
  start: "fsg-MobileFavoritesMenu-start",
  startIcon: "fsg-MobileFavoritesMenu-startIcon",
  foot: "fsg-MobileFavoritesMenu-foot",
  newSearch: "fsg-MobileFavoritesMenu-newSearch"
} as const;

const ALL_FAVORITES = "All Favorites";
const START_NEW_SEARCH = "Start New Search";

interface ShownSearch {
  readonly id: string;
  readonly query: string;
  readonly trimmedFindText: string;
}

export interface MobileFavoritesMenuProps {
  version: string;
  open: Readable<boolean>;
  siteLinks: readonly { readonly label: string; readonly icon: Icon; readonly href: string }[];
  searches: Readable<readonly { readonly id: string; readonly query: string }[]>;
  activeSearchId: Readable<string>;
  getTextSpans: (query: string) => readonly SearchBoxTextSpan[];
  activate: (searchId: string) => void;
  startSearch: (query: string) => void;
  typeNewSearch: () => void;
}

export function MobileFavoritesMenu({
  version, open, siteLinks, searches, activeSearchId, getTextSpans, activate, startSearch, typeNewSearch
}: MobileFavoritesMenuProps): HTMLElement {
  const findText = new Signal("");
  const findFocused = new Signal(false);
  const trimmedFindText = computed(() => findText.value.trim());
  const foundSearches = computed(() => searches.value.filter(({ query }) => query.toLowerCase().includes(trimmedFindText.value.toLowerCase())));
  const findField = (
    <SearchField
      label={START_NEW_SEARCH}
      value={findText}
      trailingChild={
        <IconButton
          className={MobileFavoritesMenuClass.newSearch}
          icon="add"
          label={START_NEW_SEARCH}
          onClick={() => (trimmedFindText.peek() === "" ? typeNewSearch() : startSearch(trimmedFindText.peek()))}
        />
      }
      onValueChange={value => {
        findText.value = value;
      }}
      onSubmit={() => submitFind()}
      onFocusChange={isFocused => {
        findFocused.value = isFocused;
      }}
    />
  );
  const searchList: HTMLElement = <div className={MobileFavoritesMenuClass.searchList} />;

  function blurFindField(): void {
    const { activeElement } = findField.getRootNode() as Document | ShadowRoot;

    if (activeElement instanceof HTMLElement && findField.contains(activeElement)) {
      activeElement.blur();
    }
  }

  function submitFind(): void {
    if (trimmedFindText.peek() === "") {
      return;
    }
    const [foundSearch] = foundSearches.peek();

    if (foundSearch === undefined) {
      startSearch(trimmedFindText.peek());
    } else {
      activate(foundSearch.id);
    }
  }

  function renderQuery(shownSearch: ShownSearch): Child {
    const { query } = shownSearch;

    if (query === "") {
      return <span className={MobileFavoritesMenuClass.placeholder}>{ALL_FAVORITES}</span>;
    }

    if (shownSearch.trimmedFindText === "") {
      return <SearchBoxMirror text={computed(() => query)} textSpans={computed(() => getTextSpans(query))} />;
    }
    const start = query.toLowerCase().indexOf(shownSearch.trimmedFindText.toLowerCase());
    const end = start + shownSearch.trimmedFindText.length;
    return [query.slice(0, start), <mark>{query.slice(start, end)}</mark>, query.slice(end)];
  }

  const renderedSearches = new KeyedList<ShownSearch>({
    getKey: (shownSearch): string => [shownSearch.id, shownSearch.query, shownSearch.trimmedFindText].join("\n"),
    create: (shownSearch): HTMLElement => (
      <button
        type="button"
        className={MobileFavoritesMenuClass.search}
        aria-current={computed(() => (activeSearchId.value === shownSearch.id ? "true" : null))}
        onClick={() => activate(shownSearch.id)}
      >
        {renderQuery(shownSearch)}
      </button>
    )
  });
  const startRow: HTMLElement = (
    <button type="button" className={MobileFavoritesMenuClass.start} onClick={() => startSearch(trimmedFindText.peek())}>
      {createIcon("add", MobileFavoritesMenuClass.startIcon)}
      <span>Search <b>{trimmedFindText}</b></span>
    </button>
  );

  effect(() => {
    const searchRows = renderedSearches.reconcile(foundSearches.value.map(({ id, query }) => ({ id, query, trimmedFindText: trimmedFindText.value })));

    searchList.replaceChildren(...(searchRows.length > 0 ? searchRows : [startRow]));
  });
  effect(() => {
    if (!open.value) {
      findText.value = "";
      blurFindField();
    }
  });
  return (
    <div className={MobileFavoritesMenuClass.root} data-finding={computed(() => (findFocused.value || trimmedFindText.value !== "" ? "" : null))}>
      <div className={MobileFavoritesMenuClass.brand}>
        {createIcon("logo", MobileFavoritesMenuClass.logo)}
        Favorites Search Gallery
        <span className={MobileFavoritesMenuClass.version}>{version}</span>
      </div>
      <nav className={MobileFavoritesMenuClass.navigation}>
        <div className={MobileFavoritesMenuClass.card}>
          {siteLinks.map(({ label, icon, href }) => (
            <a className={MobileFavoritesMenuClass.link} href={href} target="_blank" rel="noopener">
              {createIcon(icon, MobileFavoritesMenuClass.linkIcon)}
              {label}
            </a>
          ))}
        </div>
      </nav>
      <div className={MobileFavoritesMenuClass.divider} />
      {searchList}
      <div className={MobileFavoritesMenuClass.foot}>
        {findField}
      </div>
    </div>
  );
}
