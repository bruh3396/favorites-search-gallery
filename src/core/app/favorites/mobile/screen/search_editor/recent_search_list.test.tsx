import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { RecentSearchList, RecentSearchListClass } from "@/core/app/favorites/mobile/screen/search_editor/recent_search_list";
import { h, render } from "@/core/ui/h/h";
import RECENT_SEARCH_LIST_CSS from "@/core/app/favorites/mobile/screen/search_editor/recent_search_list.css?inline";
import { SearchBoxMirrorClass } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  list: HTMLElement;
  queries: Signal<readonly string[]>;
  search: Mock<(query: string) => void>;
  fill: Mock<(query: string) => void>;
}

function setup(): Setup {
  const queries = new Signal<readonly string[]>(["( cat ~ dog )", "fox"]);
  const search = vi.fn<(query: string) => void>();
  const fill = vi.fn<(query: string) => void>();
  const { result: list, dispose } = render(document, () => (
    <RecentSearchList
      queries={queries}
      getTextSpans={query => (query.startsWith("(") ? [{ start: 0, end: 1, tone: 0 }] : [])}
      search={search}
      fill={fill}
    />
  ));

  onTestFinished(dispose);
  return { list, queries, search, fill };
}

function getChoices(list: HTMLElement): HTMLButtonElement[] {
  return [...list.querySelectorAll<HTMLButtonElement>(`.${RecentSearchListClass.choice}`)];
}

describe("RecentSearchList", () => {
  test("lists each query, named for screen readers", () => {
    const { list } = setup();

    expect(getChoices(list).map(choice => [choice.textContent, choice.getAttribute("aria-label")]))
      .toEqual([["( cat ~ dog )", "( cat ~ dog )"], ["fox", "fox"]]);
  });

  test("colors each query's syntax", () => {
    const { list } = setup();

    expect([...list.querySelectorAll(`.${SearchBoxMirrorClass.span}`)].map(span => span.textContent)).toEqual(["("]);
  });

  test("follows the queries as they change", () => {
    const { list, queries } = setup();

    queries.value = ["fox", "wolf"];
    expect(getChoices(list).map(choice => choice.textContent)).toEqual(["fox", "wolf"]);
  });

  test("searches a query when it's chosen", () => {
    const { list, search, fill } = setup();

    getChoices(list)[1].click();
    expect([search.mock.calls, fill.mock.calls]).toEqual([[["fox"]], []]);
  });

  test("fills a query in for editing from its fill button, without searching it", () => {
    const { list, search, fill } = setup();

    list.querySelectorAll<HTMLButtonElement>("[aria-label='Edit Before Searching']")[0].click();
    expect([fill.mock.calls, search.mock.calls]).toEqual([[["( cat ~ dog )"]], []]);
  });

  test("never takes focus on press, so the keyboard stays up", () => {
    const { list } = setup();
    const press = new Event("pointerdown", { bubbles: true, cancelable: true });

    getChoices(list)[0].dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(RecentSearchListClass, RECENT_SEARCH_LIST_CSS);
  });
});
