import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { SearchBoxMirror } from "@/core/ui/components/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/text_assist/text_assist_binder";
import { createSearchBoxInput } from "@/core/ui/components/search_box/search_box_input";
import { fitSearchBox } from "@/core/ui/components/search_box/search_box_fitter";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileFavoritesSearchBarClass = {
  root: "fsg-MobileFavoritesSearchBar",
  scrim: "fsg-MobileFavoritesSearchBar-scrim",
  dock: "fsg-MobileFavoritesSearchBar-dock",
  field: "fsg-MobileFavoritesSearchBar-field",
  query: "fsg-MobileFavoritesSearchBar-query",
  placeholder: "fsg-MobileFavoritesSearchBar-placeholder",
  input: "fsg-MobileFavoritesSearchBar-input",
  clear: "fsg-MobileFavoritesSearchBar-clear",
  action: "fsg-MobileFavoritesSearchBar-action",
  panel: "fsg-MobileFavoritesSearchBar-panel"
} as const;

const LABEL = "Search Favorites";
const MAX_LINE_COUNT = 4;

export interface MobileFavoritesSearchBarProps {
  query: Readable<string>;
  text: Signal<string>;
  typing: Readable<boolean>;
  textEmpty: Readable<boolean>;
  panel: Node;
  textAssist: TextAssist;
  sizeObserver: SizeObserver;
  getTextSpans: (text: string) => readonly SearchBoxTextSpan[];
  startTyping: () => void;
  stopTyping: () => void;
  search: (query: string) => void;
}

export function MobileFavoritesSearchBar({
  query, text, typing, textEmpty, panel, textAssist, sizeObserver, getTextSpans, startTyping, stopTyping, search
}: MobileFavoritesSearchBarProps): HTMLElement {
  const { root: input, textarea } = createSearchBoxInput({ label: LABEL, text, getTextSpans });
  const queryMirror = <SearchBoxMirror text={query} textSpans={computed(() => getTextSpans(query.value))} />;
  const queryWrap: HTMLElement = (
    <div
      className={MobileFavoritesSearchBarClass.query}
      role="button"
      aria-label="Edit Search"
      aria-description={query}
      hidden={typing}
      onClick={() => beginTyping()}
    >
      <span className={MobileFavoritesSearchBarClass.placeholder} hidden={computed(() => query.value !== "")}>{LABEL}</span>
      {queryMirror}
    </div>
  );
  const root: HTMLElement = (
    <div className={MobileFavoritesSearchBarClass.root} data-typing={computed(() => (typing.value ? "" : null))}>
      <div className={MobileFavoritesSearchBarClass.scrim} onClick={stopTyping} />
      <div
        className={MobileFavoritesSearchBarClass.dock}
        onPointerdown={event => {
          if (event.target !== textarea) {
            event.preventDefault();
          }
        }}
      >
        <div className={MobileFavoritesSearchBarClass.field}>
          {queryWrap}
          <div className={MobileFavoritesSearchBarClass.input} hidden={computed(() => !typing.value)}>{input}</div>
          <div className={MobileFavoritesSearchBarClass.clear} hidden={computed(() => !typing.value || text.value === "")}>
            <IconButton
              icon="close"
              label="Clear Search"
              onClick={() => {
                text.value = "";
                textAssist.close();
              }}
            />
          </div>
          <IconButton
            className={MobileFavoritesSearchBarClass.action}
            icon={computed(() => (typing.value ? "search" : "pencil"))}
            label={computed(() => (typing.value ? "Search" : "Edit Search"))}
            disabled={computed(() => typing.value && textEmpty.value)}
            onClick={() => (typing.peek() ? search(text.peek()) : beginTyping())}
          />
        </div>
        <div className={MobileFavoritesSearchBarClass.panel} hidden={computed(() => !typing.value)}>{panel}</div>
      </div>
    </div>
  );

  function beginTyping(): void {
    startTyping();
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    fitSearchBox(textarea, root, MAX_LINE_COUNT);
  }

  function showOverflow(): void {
    queryWrap.removeAttribute("data-overflowing");
    queryWrap.toggleAttribute("data-overflowing", queryWrap.scrollWidth > queryWrap.clientWidth + 1);
  }

  bindTextAssist(textarea, { textAssist });
  textarea.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.key !== "Enter" || event.isComposing) {
      return;
    }
    event.preventDefault();

    if (!textEmpty.peek()) {
      search(text.peek());
    }
  });
  effect(() => {
    void text.value;
    fitSearchBox(textarea, root, MAX_LINE_COUNT);
  });
  effect(() => {
    if (!typing.value) {
      textarea.blur();
    }
  });
  onCleanup(sizeObserver.observe(queryMirror, showOverflow));
  onCleanup(sizeObserver.observe(queryWrap, showOverflow));
  return root;
}
