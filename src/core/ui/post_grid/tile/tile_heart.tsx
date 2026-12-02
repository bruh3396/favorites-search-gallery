import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { createIcon } from "@/core/ui/components/icon/icon";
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

export function TileHeart({ favorited, tileHeartVisibility, marksFavorited, onFavoritedChange }: TileHeartProps): HTMLElement {
  const shownFavorited = new Signal(favorited.peek());
  const pressed = computed(() => String(shownFavorited.value));
  const popping = new Signal(false);
  const previewing = new Signal(true);

  effect(() => {
    shownFavorited.value = favorited.value;
  });
  const toggle = (): void => {
    shownFavorited.value = !shownFavorited.peek();
    popping.value = shownFavorited.peek();
    previewing.value = false;
    onFavoritedChange(shownFavorited.peek());
  };
  const stopPopping = (): void => {
    popping.value = false;
  };
  const resumePreviewing = (): void => {
    previewing.value = true;
  };
  return (
    <div
      className={TileHeartClass.root}
      dataset={{
        visibility: tileHeartVisibility,
        favorited: pressed,
        popping: computed(() => String(popping.value)),
        previewing: computed(() => String(previewing.value))
      }}
    >
      <button
        className={TileHeartClass.button}
        type="button"
        aria-label="Favorite"
        aria-pressed={pressed}
        onClick={toggle}
        onPointerleave={resumePreviewing}
      >
        <span className={TileHeartClass.disc} onAnimationend={stopPopping}>
          {createIcon(computed(() => (shownFavorited.value ? "heartFilled" : "heart")), TileHeartClass.icon)}
        </span>
      </button>
      {marksFavorited && <span className={TileHeartClass.mark}>{createIcon("heartFilled", TileHeartClass.icon)}</span>}
    </div>
  );
}
