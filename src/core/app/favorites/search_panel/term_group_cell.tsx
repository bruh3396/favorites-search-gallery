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
  const release = (event: PointerEvent): void => {
    (event.currentTarget as HTMLElement).removeAttribute("data-pressed");
  };
  return (
    <div
      className={TermGroupCellClass.root}
      data-single={count === 1 ? "" : null}
      onPointerdown={event => {
        if (event.button === 0) {
          (event.currentTarget as HTMLElement).setAttribute("data-pressed", "");
        }
      }}
      onPointerup={release}
      onPointercancel={release}
      onPointerleave={release}
    >
      {tile}
      <div className={TermGroupCellClass.caption}>
        <span className={TermGroupCellClass.term}>{term}</span>
        <span className={TermGroupCellClass.count}>{String(count)}</span>
      </div>
    </div>
  );
}
