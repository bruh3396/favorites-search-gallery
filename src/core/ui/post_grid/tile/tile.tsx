import { Media, hasMedia } from "@/core/domain/media/media";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { PlainPress } from "@/core/ui/post_grid/tile/plain_press";
import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { pickDecodeWidth } from "@/core/ui/post_grid/tile/image_loading/decode_width_picker";
import { setTileAspectRatio } from "@/core/ui/post_grid/tile/tile_aspect_ratio_setter";

export const TileClass = {
  root: "fsg-Tile",
  link: "fsg-Tile-link",
  preview: "fsg-Tile-preview",
  image: "fsg-Tile-image",
  overlay: "fsg-Tile-overlay",
  newDot: "fsg-Tile-newDot",
  actions: "fsg-Tile-actions"
} as const;

export interface TileProps {
  media: Readable<Media>;
  size: Size;
  tileSize: Readable<Size>;
  objectFit: Readable<ObjectFit>;
  actions: readonly Node[];
  isNew?: boolean;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  visibilityObserver: VisibilityObserver;
  scrollContainer: Element | null;
  imageLoaderService: Pick<ImageLoaderService, "resolvePreviewUrl" | "createLoader" | "oversample">;
  href?: string;
  onPlainClick: () => boolean;
  onCtrlClick?: () => void;
}

interface PreviewElements {
  readonly root: HTMLElement;
  readonly preview: HTMLImageElement;
}

export function Tile(props: TileProps): HTMLElement {
  const { media, size, tileSize, objectFit, actions, isNew = false, viewport, imageLoaderService, href, onPlainClick, onCtrlClick } = props;
  const visible = new Signal(false);
  const preview = <img className={TileClass.preview} decoding="async" alt="" /> as HTMLImageElement;
  const canvas = <canvas className={TileClass.image} hidden /> as HTMLCanvasElement;
  const plainPress = new PlainPress(onPlainClick);
  const link =
    <a
      className={TileClass.link}
      target="_blank"
      onPointerdown={event => plainPress.press(event)}
      onClick={event => handleClick(event, () => plainPress.release(), onCtrlClick)}
    >
      {preview}{canvas}
    </a> as HTMLAnchorElement;
  const root = (
    <div className={TileClass.root} dataset={{ mediaKind: computed(() => media.value.kind) }}>
      {link}
      <div className={TileClass.overlay}>
        {isNew && <span className={TileClass.newDot} role="img" aria-label="New" />}
        <div className={TileClass.actions}>{actions}</div>
      </div>
    </div>
  );

  setTileAspectRatio(root, size);
  onCleanup(props.visibilityObserver.observe(root, props.scrollContainer, isVisible => {
    visible.value = isVisible;
  }));

  if (href !== undefined) {
    setHrefOnInteraction(link, href);
  }

  const previewUrl = computed(() => (hasMedia(media.value) ? imageLoaderService.resolvePreviewUrl(media.value) : undefined));
  const targetWidth = computed(() => pickDecodeWidth({
    tileWidth: tileSize.value.width,
    pixelRatio: viewport.readDevicePixelRatio(),
    size,
    oversample: imageLoaderService.oversample.value
  }));

  effect(() => {
    const currentPreviewUrl = previewUrl.value;

    if (currentPreviewUrl !== undefined) {
      showPreview({ root, preview }, currentPreviewUrl);
    }
  });
  onCleanup(imageLoaderService.createLoader(canvas, media, { targetWidth, objectFit }).trackVisibility(visible));
  return root;
}

function handleClick(event: MouseEvent, onPlainClick: () => boolean, onCtrlClick?: () => void): void {
  if (event.button !== 0 || event.shiftKey || event.altKey) {
    return;
  }

  if (event.ctrlKey || event.metaKey) {
    if (onCtrlClick !== undefined) {
      event.preventDefault();
      onCtrlClick();
    }
  } else if (onPlainClick()) {
    event.preventDefault();
  }
}

function setHrefOnInteraction(link: HTMLAnchorElement, href: string): void {
  const setHref = (): void => link.setAttribute("href", href);
  const removeHref = (): void => link.removeAttribute("href");

  link.tabIndex = 0;
  link.addEventListener("pointerdown", setHref);
  link.addEventListener("focus", () => {
    if (link.matches(":focus-visible")) {
      setHref();
    }
  });
  link.addEventListener("pointerleave", () => {
    if (!link.matches(":focus-visible")) {
      removeHref();
    }
  });
  link.addEventListener("blur", removeHref);
}

function showPreview({ root, preview }: PreviewElements, url: string): void {
  const takeShapeFromPreview = (): void => setTileAspectRatio(root, { width: preview.naturalWidth, height: preview.naturalHeight });

  preview.src = url;
  preview.addEventListener("animationend", () => {
    preview.dataset.entered = "";
  }, { once: true });

  if (preview.complete) {
    takeShapeFromPreview();
  } else {
    preview.hidden = true;
    preview.addEventListener("load", () => {
      takeShapeFromPreview();
      preview.hidden = false;
    }, { once: true });
  }
}
