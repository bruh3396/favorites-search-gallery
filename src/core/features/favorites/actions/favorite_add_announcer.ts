import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";

const MESSAGE_BY_FAVORITE_ADD_RESULT: Record<FavoriteAddResult, string> = {
  added: "Favorite added",
  loggedOut: "Log in to add favorites",
  failed: "Couldn't add to favorites",
  blocked: "Wait for favorites to finish loading"
};

export interface FavoriteAddAnnouncerDependencies {
  favoritesActions: Pick<FavoritesActions, "add" | "isFavorited">;
  announce: (message: string) => void;
}

export function announceFavoriteAdd(postId: string, { favoritesActions, announce }: FavoriteAddAnnouncerDependencies): void {
  if (favoritesActions.isFavorited(postId)) {
    announce("Already in favorites");
    return;
  }
  favoritesActions.add(postId).then(favoriteAddResult => announce(MESSAGE_BY_FAVORITE_ADD_RESULT[favoriteAddResult]), console.error);
}
