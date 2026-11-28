import { Readable, computed } from "@/core/utils/reactive/signal";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxIdClass = {
  root: "fsg-FavoriteLightboxId",
  button: "fsg-FavoriteLightboxId-button"
} as const;

export interface FavoriteLightboxIdProps {
  postId: Readable<string | undefined>;
  clipboard: Pick<Clipboard, "write">;
  onCopy: (postId: string) => void;
}

export function FavoriteLightboxId({ postId, clipboard, onCopy }: FavoriteLightboxIdProps): HTMLElement {
  function copyPostId(): void {
    const shownPostId = postId.peek();

    if (shownPostId !== undefined) {
      clipboard.write(shownPostId).then(() => onCopy(shownPostId), console.error);
    }
  }
  return (
    <h2 className={FavoriteLightboxIdClass.root}>
      <button type="button" className={FavoriteLightboxIdClass.button} title="Copy ID" onClick={copyPostId}>
        {computed(() => postId.value ?? "")}
      </button>
    </h2>
  ) as HTMLElement;
}
