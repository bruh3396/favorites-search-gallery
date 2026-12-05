export interface BitmapCacheConfiguration {
  readonly capacityBytes: number;
}

interface BitmapCacheDependencies {
  onEvict: (key: string) => void;
}

export class BitmapCache {
  private readonly bitmaps = new Map<string, ImageBitmap>();
  private storedBytes = 0;

  constructor(private readonly configuration: BitmapCacheConfiguration, private readonly dependencies: BitmapCacheDependencies) { }

  public has(key: string): boolean {
    return this.bitmaps.has(key);
  }

  public get(key: string): ImageBitmap | undefined {
    const bitmap = this.bitmaps.get(key);

    if (bitmap !== undefined) {
      this.bitmaps.delete(key);
      this.bitmaps.set(key, bitmap);
    }
    return bitmap;
  }

  public set(key: string, bitmap: ImageBitmap): void {
    const replacedBitmap = this.bitmaps.get(key);

    if (replacedBitmap === bitmap) {
      return;
    }

    if (replacedBitmap !== undefined) {
      this.evict(key, replacedBitmap);
    }
    this.bitmaps.set(key, bitmap);
    this.storedBytes += countBytes(bitmap);

    for (const [storedKey, storedBitmap] of this.bitmaps) {
      if (this.storedBytes <= this.configuration.capacityBytes || storedKey === key) {
        break;
      }
      this.evict(storedKey, storedBitmap);
    }
  }

  private evict(key: string, bitmap: ImageBitmap): void {
    this.bitmaps.delete(key);
    this.storedBytes -= countBytes(bitmap);
    bitmap.close();
    this.dependencies.onEvict(key);
  }
}

function countBytes(bitmap: ImageBitmap): number {
  return bitmap.width * bitmap.height * 4;
}
