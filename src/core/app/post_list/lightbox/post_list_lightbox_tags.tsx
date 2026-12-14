import { Readable, Signal, effect } from "@/core/utils/reactive/signal";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { TagCategoryPartition } from "@/core/domain/tag/tag_category_partition";
import { TagCategoryPartitionView } from "@/core/ui/tag_category_partition_view/tag_category_partition_view";
import { Token } from "@/core/ui/components/desktop/token/token";
import { h } from "@/core/ui/h/h";
import { partitionTagsByCategory } from "@/core/domain/tag/tag_category_partitioner";
import { repairScrapedTags } from "@/core/domain/tag/scraped_tag_repairer";

export interface PostListLightboxTagsProps {
  tags: Readable<string | undefined>;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "loaded" | "get" | "fetchMissing">;
  copyTag: (tag: string) => void;
  openSearchPage: (query: string) => void;
  openWikiPage: (tag: string) => void;
}

export function PostListLightboxTags({ tags, tagCategoryLibrary, copyTag, openSearchPage, openWikiPage }: PostListLightboxTagsProps): HTMLElement {
  const tagCategoryPartition = new Signal<TagCategoryPartition | null>(null);

  effect(() => {
    const currentTags = tags.value;

    tagCategoryPartition.value = null;

    if (currentTags !== undefined) {
      tagCategoryLibrary.loaded.wait().then(() => {
        if (tags.peek() !== currentTags) {
          return;
        }
        const repairedTags = repairScrapedTags(currentTags, tagCategoryLibrary.get).split(" ").filter(tag => tag !== "");
        const showTags = (): void => {
          tagCategoryPartition.value = partitionTagsByCategory(repairedTags, tagCategoryLibrary.get, (a, b) => a.localeCompare(b));
        };
        const uncategorizedTags = repairedTags.filter(tag => tagCategoryLibrary.get(tag) === undefined);

        showTags();

        if (uncategorizedTags.length > 0) {
          tagCategoryLibrary.fetchMissing(uncategorizedTags).then(() => {
            if (tags.peek() === currentTags) {
              showTags();
            }
          }, console.error);
        }
      }, console.error);
    }
  });
  const renderTags = (currentTagCategoryPartition: TagCategoryPartition): HTMLElement => h(TagCategoryPartitionView, {
    tagCategoryPartition: currentTagCategoryPartition,
    renderTag: tag => h(Token, {
      label: tag,
      onMiddleClick: () => openSearchPage(tag),
      listItems: () => [
        { label: "Search Rule34", icon: "search", shortcut: "Middle", onChoose: () => openSearchPage(tag) },
        { label: "Copy", icon: "copy", onChoose: () => copyTag(tag) },
        { label: "Rule34 Wiki", icon: "fileText", onChoose: () => openWikiPage(tag) }
      ]
    })
  });
  return <SwitchedView<TagCategoryPartition> value={tagCategoryPartition} render={renderTags} />;
}
