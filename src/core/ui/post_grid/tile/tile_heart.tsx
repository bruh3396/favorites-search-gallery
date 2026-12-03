import { Icon, createIcon } from "@/core/ui/components/icon/icon";
import { Readable, Signal, effect } from "@/core/utils/reactive/signal";
import { TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { h } from "@/core/ui/h/h";

export const TileHeartClass = {
  root: "fsg-TileHeart",
  button: "fsg-TileHeart-button",
  disc: "fsg-TileHeart-disc",
  icon: "fsg-TileHeart-icon",
  mark: "fsg-TileHeart-mark"
} as const;

export interface TileHeartProps {
  favorited: Readable<boolean>;
  tileHeartVisibility: Readable<TileHeartVisibility>;
  marksFavorited: boolean;
  onFavoritedChange: (favorited: boolean) => void;
}

// One heart per tile, so its own click state is written straight to the DOM; only the outside sources are reactive.
export function TileHeart({ favorited, tileHeartVisibility, marksFavorited, onFavoritedChange }: TileHeartProps): HTMLElement {
  const shownIcon = new Signal<Icon>("heart");
  let isFavoritedShown = false;
  const button = (
    <button className={TileHeartClass.button} type="button" aria-label="Favorite">
      <span className={TileHeartClass.disc}>{createIcon(shownIcon, TileHeartClass.icon)}</span>
    </button>
  ) as HTMLButtonElement;
  const root = (
    <div className={TileHeartClass.root} dataset={{ visibility: tileHeartVisibility, popping: "false", previewing: "true" }}>
      {button}
      {marksFavorited && <span className={TileHeartClass.mark}>{createIcon("heartFilled", TileHeartClass.icon)}</span>}
    </div>
  );
  const show = (isFavorited: boolean): void => {
    isFavoritedShown = isFavorited;
    root.dataset.favorited = String(isFavorited);
    button.setAttribute("aria-pressed", String(isFavorited));
    shownIcon.value = isFavorited ? "heartFilled" : "heart";
  };

  effect(() => show(favorited.value));
  button.addEventListener("click", () => {
    show(!isFavoritedShown);
    root.dataset.popping = String(isFavoritedShown);
    root.dataset.previewing = "false";
    onFavoritedChange(isFavoritedShown);
  });
  button.addEventListener("pointerleave", () => {
    root.dataset.previewing = "true";
  });
  button.firstElementChild!.addEventListener("animationend", () => {
    root.dataset.popping = "false";
  });
  return root;
}
