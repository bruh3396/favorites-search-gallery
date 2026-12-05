import { BitmapCache } from "@/core/features/thumbnails/bitmap_cache";

interface CoalescingBitmapCacheDependencies {
  bitmapCache: BitmapCache;
  onHit: (key: string) => void;
  onJoin: (key: string) => void;
  onCancel: (key: string) => void;
}

interface InFlightDecode {
  readonly bitmap: Promise<ImageBitmap>;
  readonly controller: AbortController;
  readonly requesters: Set<AbortSignal>;
}

export class CoalescingBitmapCache {
  private readonly inFlightDecodes: Map<string, InFlightDecode> = new Map();

  constructor(private readonly dependencies: CoalescingBitmapCacheDependencies) { }

  public has(key: string): boolean {
    return this.dependencies.bitmapCache.has(key) || this.inFlightDecodes.has(key);
  }

  public get(key: string, decode: (signal: AbortSignal) => Promise<ImageBitmap>, signal?: AbortSignal): Promise<ImageBitmap> {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason);
    }
    const cachedBitmap = this.dependencies.bitmapCache.get(key);

    if (cachedBitmap !== undefined) {
      this.dependencies.onHit(key);
      return Promise.resolve(cachedBitmap);
    }
    const inFlightDecode = this.inFlightDecodes.get(key);

    if (inFlightDecode !== undefined) {
      this.dependencies.onJoin(key);
      return this.join(key, inFlightDecode, signal);
    }
    return this.join(key, this.start(key, decode), signal);
  }

  private start(key: string, decode: (signal: AbortSignal) => Promise<ImageBitmap>): InFlightDecode {
    const controller = new AbortController();
    const inFlightDecode: InFlightDecode = { bitmap: this.decodeIntoCache(key, decode, controller.signal), controller, requesters: new Set() };
    const forget = (): void => {
      if (this.inFlightDecodes.get(key) === inFlightDecode) {
        this.inFlightDecodes.delete(key);
      }
    };

    this.inFlightDecodes.set(key, inFlightDecode);
    inFlightDecode.bitmap.then(forget, forget);
    return inFlightDecode;
  }

  private async decodeIntoCache(key: string, decode: (signal: AbortSignal) => Promise<ImageBitmap>, signal: AbortSignal): Promise<ImageBitmap> {
    const bitmap = await decode(signal);

    if (signal.aborted) {
      bitmap.close();
      throw signal.reason;
    }
    this.dependencies.bitmapCache.set(key, bitmap);
    return bitmap;
  }

  private join(key: string, inFlightDecode: InFlightDecode, signal: AbortSignal = new AbortController().signal): Promise<ImageBitmap> {
    inFlightDecode.requesters.add(signal);
    return new Promise((resolve, reject) => {
      const onAbort = (): void => {
        inFlightDecode.requesters.delete(signal);

        if (inFlightDecode.requesters.size === 0) {
          this.cancel(key, inFlightDecode, signal.reason);
        }
        reject(signal.reason);
      };

      signal.addEventListener("abort", onAbort, { once: true });
      inFlightDecode.bitmap.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
    });
  }

  private cancel(key: string, inFlightDecode: InFlightDecode, reason: unknown): void {
    this.inFlightDecodes.delete(key);
    inFlightDecode.controller.abort(reason);
    this.dependencies.onCancel(key);
  }
}
