import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const MobilePostListResultsClass = {
  root: "fsg-MobilePostListResults",
  edge: "fsg-MobilePostListResults-edge",
  empty: "fsg-MobilePostListResults-empty"
} as const;

const EDGE_LABELS: Readonly<Record<"loading" | "end", string>> = {
  loading: "Loading…",
  end: "End of results"
};

export interface MobilePostListResultsProps {
  startStatus: Readable<"loading" | "start">;
  endStatus: Readable<"loading" | "end" | "empty">;
  createGrid: (scrollContainer: HTMLElement) => Node;
}

export function MobilePostListResults({ startStatus, endStatus, createGrid }: MobilePostListResultsProps): HTMLElement {
  const root: HTMLElement = <div className={MobilePostListResultsClass.root} />;
  const endLabel = computed(() => {
    const currentEndStatus = endStatus.value;
    return currentEndStatus === "empty" ? "" : EDGE_LABELS[currentEndStatus];
  });

  root.append(
    <p className={MobilePostListResultsClass.edge} hidden={computed(() => startStatus.value === "start")}>{EDGE_LABELS.loading}</p>,
    createGrid(root),
    <p className={MobilePostListResultsClass.edge} hidden={computed(() => endStatus.value === "empty")}>{endLabel}</p>,
    <p className={MobilePostListResultsClass.empty} hidden={computed(() => endStatus.value !== "empty")}>No results</p>
  );
  return root;
}
