import { Readable, effect } from "@/core/utils/reactive/signal";
import { Favorite } from "@/core/features/favorites/favorite";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createDebouncedTask } from "@/core/utils/async/debounced_task";

export interface FavoriteAspectRatioRecorderConfiguration {
  readonly measuredCount: number;
  readonly recordDelay: number;
}

export const DEFAULT_FAVORITE_ASPECT_RATIO_RECORDER_CONFIGURATION: FavoriteAspectRatioRecorderConfiguration = { measuredCount: 50, recordDelay: 500 };

export interface FavoriteAspectRatioRecorderDependencies {
  aspectRatios: StoredValue<readonly number[]>;
  scheduler: Pick<Scheduler, "schedule">;
  results: Readable<readonly Favorite[]>;
}

export class FavoriteAspectRatioRecorder {
  private readonly measuredCount: number;
  readonly #aspectRatios: StoredValue<readonly number[]>;

  constructor(
    { measuredCount, recordDelay }: FavoriteAspectRatioRecorderConfiguration,
    { aspectRatios, scheduler, results }: FavoriteAspectRatioRecorderDependencies
  ) {
    this.measuredCount = measuredCount;
    this.#aspectRatios = aspectRatios;
    const recordDebounced = createDebouncedTask(
      { delay: recordDelay, leading: false }, scheduler,
      (favorites: readonly Favorite[]) => this.record(favorites)
    );

    effect(() => {
      const favorites = results.value;

      if (favorites.length > 0) {
        recordDebounced(favorites);
      } else {
        recordDebounced.cancel();
      }
    });
  }

  public get aspectRatios(): readonly number[] {
    return this.#aspectRatios.peek();
  }

  public record(favorites: readonly Favorite[]): void {
    const aspectRatios = favorites.slice(0, this.measuredCount).map(favorite => favorite.aspectRatio ?? SQUARE_ASPECT_RATIO);

    if (aspectRatios.length > 0 && !sameAspectRatios(aspectRatios, this.#aspectRatios.peek())) {
      this.#aspectRatios.set(aspectRatios);
    }
  }
}

function sameAspectRatios(firstAspectRatios: readonly number[], secondAspectRatios: readonly number[]): boolean {
  return firstAspectRatios.length === secondAspectRatios.length &&
    firstAspectRatios.every((aspectRatio, index) => aspectRatio === secondAspectRatios[index]);
}
