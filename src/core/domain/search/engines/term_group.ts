export interface TermGroup<Doc> {
  readonly term: string;
  readonly count: number;
  readonly representativeDoc: Doc;
}
