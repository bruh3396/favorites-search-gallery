import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { MobileSearchInputProps } from "@/core/app/shared/search_editor/mobile_search_input";
import { SearchBoxMirror } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileSearchBarClass = {
  root: "fsg-MobileSearchBar",
  scrim: "fsg-MobileSearchBar-scrim",
  dock: "fsg-MobileSearchBar-dock",
  query: "fsg-MobileSearchBar-query",
  placeholder: "fsg-MobileSearchBar-placeholder",
  expand: "fsg-MobileSearchBar-expand",
  clear: "fsg-MobileSearchBar-clear",
  action: "fsg-MobileSearchBar-action"
} as const;

export interface MobileSearchBarProps {
  label: string;
  query: Readable<string>;
  text: Signal<string>;
  typing: Readable<boolean>;
  searchPage: Node;
  renderSearchInput: (mobileSearchInputProps: Pick<MobileSearchInputProps, "fieldStartChild" | "fieldEndChild" | "onOverflowChange">) => Node;
  textAssist: TextAssist;
  sizeObserver: SizeObserver;
  getTextSpans: (text: string) => readonly SearchBoxTextSpan[];
  startTyping: () => void;
  stopTyping: () => void;
  openSearchPage: () => void;
  search: (query: string) => void;
}

export function MobileSearchBar({
  label, query, text, typing, searchPage, renderSearchInput, textAssist, sizeObserver, getTextSpans, startTyping, stopTyping, openSearchPage, search
}: MobileSearchBarProps): HTMLElement {
  const overflowing = new Signal(false);
  const queryMirror = <SearchBoxMirror text={query} textSpans={computed(() => getTextSpans(query.value))} />;
  const queryWrap: HTMLElement = (
    <div
      className={MobileSearchBarClass.query}
      role="button"
      aria-label="Edit Search"
      aria-description={query}
      hidden={typing}
      onClick={startTyping}
    >
      <span className={MobileSearchBarClass.placeholder} hidden={computed(() => query.value !== "")}>{label}</span>
      {queryMirror}
    </div>
  );
  const root: HTMLElement = (
    <div className={MobileSearchBarClass.root} data-typing={computed(() => (typing.value ? "" : null))}>
      <div className={MobileSearchBarClass.scrim} onClick={stopTyping} />
      <div
        className={MobileSearchBarClass.dock}
        onPointerdown={event => {
          if (!(event.target instanceof HTMLTextAreaElement)) {
            event.preventDefault();
          }
        }}
      >
        {renderSearchInput({
          fieldStartChild: queryWrap,
          fieldEndChild: [
            <div className={MobileSearchBarClass.expand} hidden={computed(() => !typing.value || !overflowing.value)}>
              <IconButton icon="expand" label="Expand" onClick={openSearchPage} />
            </div>,
            <div className={MobileSearchBarClass.clear} hidden={computed(() => !typing.value || text.value === "")}>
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
              className={MobileSearchBarClass.action}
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
