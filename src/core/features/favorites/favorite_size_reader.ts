import { Favorite } from "@/core/features/favorites/favorite";
import { Size } from "@/core/utils/geometry/size";

export function readFavoriteSize(favorite: Pick<Favorite, "getMetric">): Size {
  return { width: favorite.getMetric("width"), height: favorite.getMetric("height") };
}
