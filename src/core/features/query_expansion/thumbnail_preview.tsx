import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const ThumbnailPreviewClass = {
  root: "fsg-ThumbnailPreview",
  slot: "fsg-ThumbnailPreview-slot",
  thumbnail: "fsg-ThumbnailPreview-thumbnail"
} as const;

const SLOT_COUNT = 6;

export interface ThumbnailPreviewProps<Doc> {
  previewedDocs: Readable<readonly Doc[]>;
  resolveThumbnailUrl: (doc: Doc) => string;
}

export function ThumbnailPreview<Doc>({ previewedDocs, resolveThumbnailUrl }: ThumbnailPreviewProps<Doc>): HTMLElement {
  const thumbnailUrls = computed(() => previewedDocs.value.slice(0, SLOT_COUNT).map(resolveThumbnailUrl));
  return (
    <div className={ThumbnailPreviewClass.root}>
      {Array.from({ length: SLOT_COUNT }, (_, index) => {
        const thumbnailUrl = computed(() => thumbnailUrls.value.at(index) ?? null);
        return (
          <div className={ThumbnailPreviewClass.slot}>
            <img
              className={ThumbnailPreviewClass.thumbnail}
              alt=""
              loading="lazy"
              decoding="async"
              src={computed(() => thumbnailUrl.value ?? "")}
              hidden={computed(() => thumbnailUrl.value === null)}
            />
          </div>
        );
      })}
    </div>
  );
}
