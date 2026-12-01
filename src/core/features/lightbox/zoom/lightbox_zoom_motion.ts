import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxZoom } from "@/core/features/lightbox/zoom/lightbox_zoom";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { createDebouncedTask } from "@/core/utils/async/debounced_task";
import { onCleanup } from "@/core/utils/reactive/scope";

type LightboxZoomView = ReturnType<LightboxZoom["view"]["peek"]>;

export interface LightboxZoomMotionConfiguration {
  readonly settleDelay: number;
}

export interface LightboxZoomMotionDependencies {
  scheduler: Pick<Scheduler, "schedule">;
  lightboxZoom: Pick<LightboxZoom, "view" | "isZoomed">;
}

export class LightboxZoomMotion {
  public readonly isMoving: Readable<boolean>;
  public readonly hasSettledSinceZoom: Readable<boolean>;

  constructor(configuration: LightboxZoomMotionConfiguration, { scheduler, lightboxZoom }: LightboxZoomMotionDependencies) {
    const settledView = new Signal(lightboxZoom.view.peek());
    const settleView = createDebouncedTask({ delay: configuration.settleDelay, leading: false }, scheduler, (lightboxZoomView: LightboxZoomView) => {
      settledView.value = lightboxZoomView;
    });
    const hasSettledSinceZoom = new Signal(false);

    this.isMoving = computed(() => lightboxZoom.view.value !== settledView.value);
    this.hasSettledSinceZoom = hasSettledSinceZoom;
    effect(() => settleView(lightboxZoom.view.value));
    effect(() => {
      if (!lightboxZoom.isZoomed.value) {
        hasSettledSinceZoom.value = false;
      } else if (!this.isMoving.value) {
        hasSettledSinceZoom.value = true;
      }
    });
    onCleanup(() => settleView.cancel());
  }
}
