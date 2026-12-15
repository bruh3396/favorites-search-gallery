import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { MobileFavoritesSearchInputProps } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_input";
import { SearchBoxMirror } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileFavoritesSearchBarClass = {
  root: "fsg-MobileFavoritesSearchBar",
  scrim: "fsg-MobileFavoritesSearchBar-scrim",
  dock: "fsg-MobileFavoritesSearchBar-dock",
  query: "fsg-MobileFavoritesSearchBar-query",
  placeholder: "fsg-MobileFavoritesSearchBar-placeholder",
  expand: "fsg-MobileFavoritesSearchBar-expand",
  clear: "fsg-MobileFavoritesSearchBar-clear",
  action: "fsg-MobileFavoritesSearchBar-action"
} as const;

const LABEL = "Search Favorites";

export interface MobileFavoritesSearchBarProps {
  query: Readable<string>;
  text: Signal<string>;
  typing: Readable<boolean>;
  searchPage: Node;
  renderSearchInput: (mobileFavoritesSearchInputProps: Pick<MobileFavoritesSearchInputProps, "fieldStartChild" | "fieldEndChild" | "onOverflowChange">) => Node;
  textAssist: TextAssist;
  sizeObserver: SizeObserver;
  getTextSpans: (text: string) => readonly SearchBoxTextSpan[];
  startTyping: () => void;
  stopTyping: () => void;
  openSearchPage: () => void;
  search: (query: string) => void;
}

export function MobileFavoritesSearchBar({
  query, text, typing, searchPage, renderSearchInput, textAssist, sizeObserver, getTextSpans, startTyping, stopTyping, openSearchPage, search
}: MobileFavoritesSearchBarProps): HTMLElement {
  const overflowing = new Signal(false);
  const queryMirror = <SearchBoxMirror text={query} textSpans={computed(() => getTextSpans(query.value))} />;
  const queryWrap: HTMLElement = (
    <div
      className={MobileFavoritesSearchBarClass.query}
      role="button"
      aria-label="Edit Search"
      aria-description={query}
      hidden={typing}
      onClick={startTyping}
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
          if (!(event.target instanceof HTMLTextAreaElement)) {
            event.preventDefault();
          }
        }}
      >
        {renderSearchInput({
          fieldStartChild: queryWrap,
          fieldEndChild: [
            <div className={MobileFavoritesSearchBarClass.expand} hidden={computed(() => !typing.value || !overflowing.value)}>
              <IconButton icon="expand" label="Expand" onClick={openSearchPage} />
            </div>,
            <div className={MobileFavoritesSearchBarClass.clear} hidden={computed(() => !typing.value || text.value === "")}>
              <IconButton
                icon="close"
                label="Clear Search"
                onClick={() => {
                  text.value = "";
                  textAssist.close();
                }}
              />
            </div>,
            <CircleButton
              className={MobileFavoritesSearchBarClass.action}
              look="outlined"
              icon={computed(() => (typing.value ? "search" : "pencil"))}
              label={computed(() => (typing.value ? "Search" : "Edit Search"))}
              onClick={() => (typing.peek() ? search(text.peek()) : startTyping())}
            />
          ],
          onOverflowChange: isOverflowing => {
            overflowing.value = isOverflowing;
          }
        })}
      </div>
      {searchPage}
    </div>
  );

  function showOverflow(): void {
    queryWrap.removeAttribute("data-overflowing");
    queryWrap.toggleAttribute("data-overflowing", queryWrap.scrollWidth > queryWrap.clientWidth + 1);
  }

  onCleanup(sizeObserver.observe(queryMirror, showOverflow));
  onCleanup(sizeObserver.observe(queryWrap, showOverflow));
  return root;
}
