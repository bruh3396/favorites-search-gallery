import { Child, h } from "@/core/ui/h/h";
import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { LongPressConfiguration, bindLongPress } from "@/core/ui/gestures/long_press_binder";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FindField } from "@/core/ui/components/mobile/find_field/find_field";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SearchBoxMirror } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";

export const MobileFavoritesDrawerClass = {
  root: "fsg-MobileFavoritesDrawer",
  brand: "fsg-MobileFavoritesDrawer-brand",
  logo: "fsg-MobileFavoritesDrawer-logo",
  version: "fsg-MobileFavoritesDrawer-version",
  navigation: "fsg-MobileFavoritesDrawer-navigation",
  card: "fsg-MobileFavoritesDrawer-card",
  link: "fsg-MobileFavoritesDrawer-link",
  linkIcon: "fsg-MobileFavoritesDrawer-linkIcon",
  divider: "fsg-MobileFavoritesDrawer-divider",
  searchList: "fsg-MobileFavoritesDrawer-searchList",
  search: "fsg-MobileFavoritesDrawer-search",
  placeholder: "fsg-MobileFavoritesDrawer-placeholder",
  start: "fsg-MobileFavoritesDrawer-start",
  startIcon: "fsg-MobileFavoritesDrawer-startIcon",
  foot: "fsg-MobileFavoritesDrawer-foot",
  newSearch: "fsg-MobileFavoritesDrawer-newSearch"
} as const;

const LONG_PRESS_CONFIGURATION: LongPressConfiguration = { duration: 450, tolerance: 8 };
const ALL_FAVORITES = "All Favorites";
const START_NEW_SEARCH = "Start New Search";

interface ShownSearch {
  readonly id: string;
  readonly query: string;
  readonly trimmedFindText: string;
}

export interface MobileFavoritesDrawerProps {
  version: string;
  open: Readable<boolean>;
  siteLinks: readonly { readonly label: string; readonly icon: Icon; readonly href: string }[];
  pages: readonly { readonly label: string; readonly icon: Icon; open: () => void }[];
  searches: Readable<readonly { readonly id: string; readonly query: string }[]>;
  activeSearchId: Readable<string>;
  getTextSpans: (query: string) => readonly SearchBoxTextSpan[];
  searchMenuChild: Child;
  scheduler: Pick<Scheduler, "schedule">;
  activate: (searchId: string) => void;
  startSearch: (query: string) => void;
  typeNewSearch: () => void;
  openSearchMenu: (searchId: string, anchor: HTMLElement) => void;
}

export function MobileFavoritesDrawer({
  version, open, siteLinks, pages, searches, activeSearchId, getTextSpans, searchMenuChild, scheduler, activate, startSearch, typeNewSearch, openSearchMenu
}: MobileFavoritesDrawerProps): HTMLElement {
  const findText = new Signal("");
  const findFocused = new Signal(false);
  const trimmedFindText = computed(() => findText.value.trim());
  const foundSearches = computed(() => searches.value.filter(({ query }) => query.toLowerCase().includes(trimmedFindText.value.toLowerCase())));
  const findField = (
    <FindField
      label={START_NEW_SEARCH}
      value={findText}
      trailingChild={
        <CircleButton
          className={MobileFavoritesDrawerClass.newSearch}
          look="filled"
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
  const searchList: HTMLElement = <div className={MobileFavoritesDrawerClass.searchList} />;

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
      return <span className={MobileFavoritesDrawerClass.placeholder}>{ALL_FAVORITES}</span>;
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
    create: (shownSearch): HTMLElement => {
      const searchRow: HTMLElement = (
        <button
          type="button"
          className={MobileFavoritesDrawerClass.search}
          aria-current={computed(() => (activeSearchId.value === shownSearch.id ? "true" : null))}
          onClick={() => activate(shownSearch.id)}
        >
          {renderQuery(shownSearch)}
        </button>
      );

      bindLongPress(searchRow, LONG_PRESS_CONFIGURATION, { scheduler, onLongPress: () => openSearchMenu(shownSearch.id, searchRow) });
      return searchRow;
    }
  });
  const startRow: HTMLElement = (
    <button type="button" className={MobileFavoritesDrawerClass.start} onClick={() => startSearch(trimmedFindText.peek())}>
      {createIcon("add", MobileFavoritesDrawerClass.startIcon)}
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
    <div className={MobileFavoritesDrawerClass.root} data-finding={computed(() => (findFocused.value || trimmedFindText.value !== "" ? "" : null))}>
      <div className={MobileFavoritesDrawerClass.brand}>
        {createIcon("logo", MobileFavoritesDrawerClass.logo)}
        Favorites Search Gallery
        <span className={MobileFavoritesDrawerClass.version}>{version}</span>
      </div>
      <nav className={MobileFavoritesDrawerClass.navigation}>
        {[
          siteLinks.map(({ label, icon, href }) => (
            <a className={MobileFavoritesDrawerClass.link} href={href} target="_blank" rel="noopener">{renderLinkContent(label, icon)}</a>
          )),
          pages.map(({ label, icon, open: openPage }) => (
            <button type="button" className={MobileFavoritesDrawerClass.link} onClick={openPage}>{renderLinkContent(label, icon)}</button>
          ))
        ].map(links => <div className={MobileFavoritesDrawerClass.card}>{links}</div>)}
      </nav>
      <div className={MobileFavoritesDrawerClass.divider} />
      {searchList}
      <div className={MobileFavoritesDrawerClass.foot}>
        {findField}
      </div>
      {searchMenuChild}
    </div>
  );
}

function renderLinkContent(label: string, icon: Icon): Child {
  return [createIcon(icon, MobileFavoritesDrawerClass.linkIcon), label];
}
