import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { ProgressArc } from "@/core/ui/components/desktop/progress_arc/progress_arc";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";

export const PostListFeedEdgeClass = {
  root: "fsg-PostListFeedEdge",
  end: "fsg-PostListFeedEdge-end"
} as const;

export interface PostListFeedEdgeProps {
  status: Readable<"loading" | "end">;
  promptChild?: Child;
}

export function PostListFeedEdge({ status, promptChild }: PostListFeedEdgeProps): HTMLElement {
  return (
    <div className={PostListFeedEdgeClass.root}>
      <ToggledView when={computed(() => status.value === "loading")} render={() => <ProgressArc label="Loading more posts" />} />
      <div hidden={computed(() => status.value !== "loading")}>{promptChild}</div>
      <p className={PostListFeedEdgeClass.end} hidden={computed(() => status.value !== "end")}>End of results</p>
    </div>
  );
}
