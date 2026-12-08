import { TagCategoryPartition } from "@/core/domain/tag/tag_category_partition";
import { h } from "@/core/ui/h/h";

export const TagCategoryPartitionViewClass = {
  root: "fsg-TagCategoryPartitionView",
  group: "fsg-TagCategoryPartitionView-group"
} as const;

export interface TagCategoryPartitionViewProps {
  tagCategoryPartition: TagCategoryPartition;
  renderTag: (tag: string) => HTMLElement;
}

export function TagCategoryPartitionView({ tagCategoryPartition, renderTag }: TagCategoryPartitionViewProps): HTMLElement {
  return (
    <div className={TagCategoryPartitionViewClass.root}>
      {[...tagCategoryPartition].map(([category, tags]) => (
        <ul className={TagCategoryPartitionViewClass.group} data-tag-category={category}>
          {tags.map(tag => <li>{renderTag(tag)}</li>)}
        </ul>
      ))}
    </div>
  );
}
