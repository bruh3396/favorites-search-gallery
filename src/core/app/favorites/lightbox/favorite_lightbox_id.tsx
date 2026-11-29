import { Readable, computed } from "@/core/utils/reactive/signal";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { ContextMenu } from "@/core/ui/components/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxIdClass = {
  root: "fsg-FavoriteLightboxId",
  button: "fsg-FavoriteLightboxId-button"
} as const;

export interface FavoriteLightboxIdProps {
  postId: Readable<string | undefined>;
  clipboard: Pick<Clipboard, "write">;
  onCopy: (postId: string) => void;
  findInAll: () => void;
}

export function FavoriteLightboxId({ postId, clipboard, onCopy, findInAll }: FavoriteLightboxIdProps): HTMLElement {
  function copyPostId(shownPostId: string): void {
    clipboard.write(shownPostId).then(() => onCopy(shownPostId), console.error);
  }
  return (
    <h2 className={FavoriteLightboxIdClass.root}>
      {h(ContextMenu, {
        target: <button type="button" className={FavoriteLightboxIdClass.button}>{computed(() => postId.value ?? "")}</button> as HTMLElement,
        opensOn: "click",
        listItems: (): readonly ContextMenuItem[] => {
          const shownPostId = postId.peek();
          return shownPostId === undefined ? [] : [
            { label: "Copy", icon: "copy", onChoose: () => copyPostId(shownPostId) },
            { label: "Find in All", icon: "locate", onChoose: findInAll }
          ];
        }
      })}
    </h2>
  ) as HTMLElement;
}
