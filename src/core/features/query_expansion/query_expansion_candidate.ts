import { TagCategory } from "@/core/domain/tag/tag_category";

export interface QueryExpansionCandidate<Doc> {
  readonly term: string;
  readonly category: TagCategory;
  readonly isExpansionTerm: boolean;
  readonly addedDocs: readonly Doc[];
}
