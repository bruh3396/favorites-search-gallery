import { Favorite } from "@/core/features/favorites/favorite";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";

export function readFavoriteAspectRatios(favorites: readonly Pick<Favorite, "aspectRatio">[]): Float64Array {
  const aspectRatios = new Float64Array(favorites.length);

  for (let index = 0; index < favorites.length; index += 1) {
    aspectRatios[index] = favorites[index].aspectRatio ?? SQUARE_ASPECT_RATIO;
  }
  return aspectRatios;
}
