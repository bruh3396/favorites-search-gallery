import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { StatusText } from "@/core/ui/components/desktop/status_text/status_text";

export const PostListWaitStatusClass = {
  root: "fsg-PostListWaitStatus",
  spinner: "fsg-PostListWaitStatus-spinner",
  link: "fsg-PostListWaitStatus-link"
} as const;

export interface PostListWaitStatusProps {
  status: Readable<"loading" | "retrying" | null>;
  pageNumber: Readable<number>;
  pageUrl: Readable<string>;
  promptChild?: Child;
}

export function PostListWaitStatus({ status, pageNumber, pageUrl, promptChild }: PostListWaitStatusProps): HTMLElement {
  return (
    <div className={PostListWaitStatusClass.root} data-status={status} hidden={computed(() => status.value === null)}>
      <span className={PostListWaitStatusClass.spinner} aria-hidden="true" />
      <StatusText text={computed(() => (status.value === "retrying" ? "Retrying…" : "Loading…"))} />
      <a className={PostListWaitStatusClass.link} href={pageUrl} hidden={computed(() => status.value !== "retrying")}>
        {computed(() => `Page ${pageNumber.value}`)}
      </a>
      {promptChild}
    </div>
  );
}
