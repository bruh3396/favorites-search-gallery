import { FavoritesAutocompleteDependencies, createFavoritesAutocomplete } from "@/core/app/favorites/autocomplete/favorites_autocomplete";
import { QueryExpansionPane, QueryExpansionPaneProps } from "@/core/features/query_expansion/query_expansion_pane";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/button/button";
import { FAVORITES_TOOL_DEFINITIONS } from "@/core/app/favorites/favorites_tool";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { SearchField } from "@/core/ui/components/search_field/search_field";
import { ThumbnailPreview } from "@/core/features/query_expansion/thumbnail_preview";
import { h } from "@/core/ui/h/h";

const SEED_TERM_LABEL = "Add Tags";

export interface FavoritesQueryExpansionDependencies {
  queryExpansion: QueryExpansionPaneProps<Favorite>["queryExpansion"];
  favoritesService: FavoritesAutocompleteDependencies["favoritesService"];
  snippetLibrary: FavoritesAutocompleteDependencies["snippetLibrary"];
  tagCategoryLibrary: FavoritesAutocompleteDependencies["tagCategoryLibrary"];
  navigator: FavoritesAutocompleteDependencies["navigator"];
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl">;
  favoritesWorkspace: Pick<FavoritesWorkspace, "activeTabId" | "searchInTab">;
  copyText: (text: string, message: string) => void;
  openDraftSnippet: (query: string) => void;
}

export function composeFavoritesQueryExpansion(dependencies: FavoritesQueryExpansionDependencies): HTMLElement {
  const {
    queryExpansion, favoritesService, snippetLibrary, tagCategoryLibrary, navigator, remoteMedia, favoritesWorkspace, copyText, openDraftSnippet
  } = dependencies;
  return h(QueryExpansionPane<Favorite>, {
    title: FAVORITES_TOOL_DEFINITIONS.queryExpansion.label,
    queryExpansion,
    createSeedTermInput: addSeedTerms => {
      const typedSeedTerms = new Signal("");
      const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({
        favoritesService, snippetLibrary, tagCategoryLibrary, navigator
      });
      return h(SearchField, {
        label: SEED_TERM_LABEL,
        value: typedSeedTerms,
        textAssist,
        activeDescendantElement,
        popupChild,
        onValueChange: value => {
          typedSeedTerms.value = value;
        },
        onSubmit: value => {
          addSeedTerms(value);
          typedSeedTerms.value = "";
          textAssist.close();
        }
      });
    },
    createPreview: previewedDocs => h(ThumbnailPreview<Favorite>, {
      previewedDocs,
      resolveThumbnailUrl: favorite => remoteMedia.resolvePreviewUrl(favorite.media)
    }),
    search: query => favoritesWorkspace.searchInTab(favoritesWorkspace.activeTabId.peek(), query),
    copy: query => copyText(query, "Copied query"),
    actionsChild: h(Button, {
      label: "New Snippet",
      disabled: computed(() => queryExpansion.query.value === ""),
      onClick: () => openDraftSnippet(queryExpansion.query.peek())
    })
  });
}
