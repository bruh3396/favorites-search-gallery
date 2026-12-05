import { ThumbnailEvents } from "@/core/boundary/ports/thumbnail_events/thumbnail_events";
import { doNothing } from "@/core/utils/function/function_utilities";

export const SILENT_THUMBNAIL_EVENTS: ThumbnailEvents = {
  onRequest: doNothing,
  onPrefetch: doNothing,
  onCacheHit: doNothing,
  onJoin: doNothing,
  onDecodeStart: doNothing,
  onDecodeEnd: doNothing,
  onCancel: doNothing,
  onEvict: doNothing
};
