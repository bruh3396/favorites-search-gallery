import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { createDebouncedTask } from "@/core/utils/async/debounced_task";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface LightboxDecodeSizeConfiguration {
  readonly settleDelay: number;
}

export interface LightboxDecodeSizeDependencies {
  scheduler: Pick<Scheduler, "schedule">;
  viewport: Pick<Viewport, "readSize" | "readDevicePixelRatio">;
  frameSize: Readable<Size>;
}

export class LightboxDecodeSize {
  public readonly size: Readable<Size>;

  constructor(configuration: LightboxDecodeSizeConfiguration, { scheduler, viewport, frameSize }: LightboxDecodeSizeDependencies) {
    const settledFrameSize = new Signal<Size | undefined>(undefined);
    const settleFrameSize = createDebouncedTask({ delay: configuration.settleDelay, leading: false }, scheduler, (size: Size) => {
      settledFrameSize.value = size;
    });

    effect(() => {
      const size = frameSize.value;

      if (size.width <= 0 || size.height <= 0) {
        return;
      }

      if (settledFrameSize.peek() === undefined) {
        settledFrameSize.value = size;
        return;
      }
      settleFrameSize(size);
    });
    onCleanup(() => settleFrameSize.cancel());
    this.size = computed(() => {
      const { width, height } = settledFrameSize.value ?? viewport.readSize();
      const devicePixelRatio = viewport.readDevicePixelRatio();
      return { width: Math.round(width * devicePixelRatio), height: Math.round(height * devicePixelRatio) };
    });
  }
}
