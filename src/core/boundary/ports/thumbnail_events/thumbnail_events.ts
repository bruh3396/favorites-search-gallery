export interface ThumbnailEvents {
  onRequest: (key: string) => void;
  onPrefetch: (key: string) => void;
  onCacheHit: (key: string) => void;
  onJoin: (key: string) => void;
  onDecodeStart: (key: string) => void;
  onDecodeEnd: (key: string) => void;
  onCancel: (key: string) => void;
  onEvict: (key: string) => void;
}
