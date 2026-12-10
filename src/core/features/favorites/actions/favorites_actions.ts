import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { LocalFavorites } from "@/core/boundary/ports/local_favorites/local_favorites";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RemoteFavorites } from "@/core/boundary/ports/remote_favorites/remote_favorites";
import { Signal } from "@/core/utils/reactive/signal";

export interface FavoritesActionsConfiguration {
  readonly favoritedByDefault: boolean;
  readonly userLoggedIn: boolean;
}

export interface FavoritesActionsDependencies {
  remoteFavorites: Pick<RemoteFavorites, "add" | "remove">;
  localFavorites: Pick<LocalFavorites, "remove">;
  acceptsChanges: () => boolean;
}

export class FavoritesActions {
  private readonly favorited = new Map<string, Signal<boolean>>();
  private readonly markedPostIds = new Set<string>();
  readonly #added = new Emitter<string>();
  readonly #removed = new Emitter<string>();

  constructor(private readonly configuration: FavoritesActionsConfiguration, private readonly dependencies: FavoritesActionsDependencies) { }

  public get added(): Occurrence<string> {
    return this.#added;
  }

  public get removed(): Occurrence<string> {
    return this.#removed;
  }

  public async add(postId: string): Promise<FavoriteAddResult> {
    if (!this.configuration.userLoggedIn) {
      return "loggedOut";
    }

    if (!this.dependencies.acceptsChanges()) {
      return "blocked";
    }
    const isFavorited = this.getSignal(postId);

    if (isFavorited.peek()) {
      return "added";
    }
    isFavorited.value = true;
    const remoteFavoriteAddResult = await this.dependencies.remoteFavorites.add(postId);

    if (remoteFavoriteAddResult === "added") {
      this.#added.emit(postId);
    } else {
      isFavorited.value = false;
    }
    return remoteFavoriteAddResult;
  }

  public async remove(postId: string): Promise<boolean> {
    if (!this.dependencies.acceptsChanges()) {
      return false;
    }
    const isRemoved = await this.dependencies.remoteFavorites.remove(postId);

    if (isRemoved) {
      this.getSignal(postId).value = false;
      this.#removed.emit(postId);
      await this.dependencies.localFavorites.remove([postId]);
    }
    return isRemoved;
  }

  public isFavorited(postId: string): boolean {
    return this.getSignal(postId).value;
  }

  public markFavorited(postIds: readonly string[]): void {
    for (const postId of postIds) {
      this.markedPostIds.add(postId);
      const existing = this.favorited.get(postId);

      if (existing !== undefined) {
        existing.value = true;
      }
    }
  }

  private getSignal(postId: string): Signal<boolean> {
    const existing = this.favorited.get(postId);

    if (existing !== undefined) {
      return existing;
    }
    const isFavorited = new Signal(this.configuration.favoritedByDefault || this.markedPostIds.has(postId));

    this.favorited.set(postId, isFavorited);
    return isFavorited;
  }
}
