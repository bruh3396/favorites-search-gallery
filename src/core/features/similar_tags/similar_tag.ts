export interface SimilarTag<Doc> {
  readonly tag: string;
  readonly isChecked: boolean;
  readonly addedDocs: readonly Doc[];
}
