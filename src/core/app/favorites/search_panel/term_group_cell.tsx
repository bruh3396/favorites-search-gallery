import { h } from "@/core/ui/h/h";

export const TermGroupCellClass = {
  root: "fsg-TermGroupCell",
  caption: "fsg-TermGroupCell-caption",
  term: "fsg-TermGroupCell-term",
  count: "fsg-TermGroupCell-count"
} as const;

export interface TermGroupCellProps {
  term: string;
  count: number;
  tile: HTMLElement;
}

export function TermGroupCell({ term, count, tile }: TermGroupCellProps): HTMLElement {
  return (
    <div className={TermGroupCellClass.root} data-single={count === 1 ? "" : null}>
      {tile}
      <div className={TermGroupCellClass.caption}>
        <span className={TermGroupCellClass.term}>{term}</span>
        <span className={TermGroupCellClass.count}>{String(count)}</span>
      </div>
    </div>
  );
}
