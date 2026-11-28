import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxId } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface FavoritesLightboxDependencies extends Omit<LightboxDependencies<Favorite>, "preferences" | "locateItem" | "details" | "favorite"> {
  preferences: LightboxDependencies<Favorite>["preferences"] & Pick<AppPreferences["favorites"]["lightbox"], "details">;
  clipboard: Pick<Clipboard, "write">;
  tagCategoryResolver: Pick<TagCategoryResolver, "resolve">;
  onIdCopy: (postId: string) => void;
  favoritesService: Pick<FavoritesService, "isFavorited" | "actions" | "countFavoritesWithTag">;
  favoritesWorkspace: Pick<FavoritesWorkspace, "countMatchedFavoritesWithTag" | "locate" | "turnToPageContaining" | "reveal">;
  searchInNewTab: (query: string, favorite: Favorite) => void;
  openSearchPage: (query: string) => void;
}

export function createFavoritesLightbox(dependencies: FavoritesLightboxDependencies): Lightbox<Favorite> {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, actions: lightboxActions, lightboxKeyBindings, preferences: favoritesLightboxPreferences,
    clipboard, tagCategoryResolver, onIdCopy, favoritesService, favoritesWorkspace, searchInNewTab, openSearchPage
  } = dependencies;
  const lightbox = createLightbox<Favorite>({
    scheduler, sizeObserver, viewport, remoteMedia, actions: lightboxActions, preferences: favoritesLightboxPreferences, lightboxKeyBindings,
    locateItem: favorite => favoritesWorkspace.locate(favorite),
    details: {
      isOpen: favoritesLightboxPreferences.details.isOpen,
      createContent: favorite => ({
        titleChild: h(FavoriteLightboxId, {
          postId: computed(() => favorite.value?.id), clipboard,
          onCopy: onIdCopy
        }),
        bodyChild: h(FavoriteLightboxTags, {
          favorite, tagCategoryResolver,
          countFavoritesWithTag: favoritesService.countFavoritesWithTag,
          countMatchedFavoritesWithTag: tag => favoritesWorkspace.countMatchedFavoritesWithTag(tag),
          searchInNewTab: (query): void => {
            const currentFavorite = favorite.peek();

            if (currentFavorite !== undefined) {
              searchInNewTab(query, currentFavorite);
            }
          },
          openSearchPage
        })
      })
    },
    favorite: {
      isFavorited: favorite => favoritesService.isFavorited(favorite.id),
      add: (favorite): void => {
        favoritesService.actions.add(favorite.id).catch(console.error);
      }
    }
  });

  lightbox.settled.on(favorite => favoritesWorkspace.turnToPageContaining(favorite));
  lightbox.closed.on(favorite => favoritesWorkspace.reveal(favorite));
  return lightbox;
}
