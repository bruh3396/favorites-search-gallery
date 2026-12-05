import { Readable, computed } from "@/core/utils/reactive/signal";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

export interface FavoritesTab {
  readonly session: FavoritesSession;
  readonly title: Readable<string>;
  readonly focusSearch: Emitter<void>;
  readonly virtualGridHandle: VirtualGridHandle;
}

export function createFavoritesTab(favoritesSession: FavoritesSession): FavoritesTab {
  return {
    session: favoritesSession,
    title: computed(() => favoritesSession.query.value || "New"),
    focusSearch: new Emitter(),
    virtualGridHandle: new VirtualGridHandle()
  };
}
