import { Readable, computed } from "@/core/utils/reactive/signal";
import { ProgressArc } from "@/core/ui/components/progress_arc/progress_arc";
import { ToggledView } from "@/core/ui/components/toggled_view/toggled_view";
import { h } from "@/core/ui/h/h";

export const PostListFeedEdgeClass = {
  root: "fsg-PostListFeedEdge",
  end: "fsg-PostListFeedEdge-end"
} as const;

export interface PostListFeedEdgeProps {
  status: Readable<"loading" | "end">;
}

export function PostListFeedEdge({ status }: PostListFeedEdgeProps): HTMLElement {
  return (
    <div className={PostListFeedEdgeClass.root}>
      <ToggledView when={computed(() => status.value === "loading")} render={() => <ProgressArc label="Loading more posts" />} />
      <p className={PostListFeedEdgeClass.end} hidden={computed(() => status.value !== "end")}>End of results</p>
    </div>
  );
}
