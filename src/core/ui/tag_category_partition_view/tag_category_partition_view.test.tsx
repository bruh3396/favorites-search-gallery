import { TagCategoryPartitionView, TagCategoryPartitionViewClass } from "@/core/ui/tag_category_partition_view/tag_category_partition_view";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import TAG_CATEGORY_PARTITION_VIEW_CSS from "@/core/ui/tag_category_partition_view/tag_category_partition_view.css?inline";
import { TagCategoryPartition } from "@/core/domain/tag/tag_category_partition";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderView(tagCategoryPartition: TagCategoryPartition): HTMLElement {
  return render(document, () => (
    <TagCategoryPartitionView tagCategoryPartition={tagCategoryPartition} renderTag={tag => <button type="button">{tag}</button>} />
  )).result;
}

function readGroups(element: HTMLElement): [string, string[]][] {
  return [...element.querySelectorAll<HTMLElement>(`.${TagCategoryPartitionViewClass.group}`)].map(group => [
    group.dataset.tagCategory ?? "",
    [...group.querySelectorAll("button")].map(tag => tag.textContent ?? "")
  ]);
}

describe("TagCategoryPartitionView", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(TagCategoryPartitionViewClass, TAG_CATEGORY_PARTITION_VIEW_CSS);
  });

  test("renders each category's tags in order, marked with the category", () => {
    const element = renderView(new Map([["artist", ["some_artist"]], ["general", ["solo", "smile"]]]));

    expect(readGroups(element)).toEqual([["artist", ["some_artist"]], ["general", ["solo", "smile"]]]);
  });

  test("renders no categories for an empty partition", () => {
    expect(readGroups(renderView(new Map()))).toEqual([]);
  });
});
