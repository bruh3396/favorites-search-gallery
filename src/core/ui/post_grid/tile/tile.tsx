import { Media, hasMedia } from "@/core/domain/media/media";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { PlainPress } from "@/core/ui/post_grid/tile/plain_press";
import { Size } from "@/core/utils/geometry/size";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";
import { setTileAspectRatio } from "@/core/ui/post_grid/tile/tile_aspect_ratio_setter";

export const TileClass = {
  root: "fsg-Tile",
  link: "fsg-Tile-link",
  placeholder: "fsg-Tile-placeholder",
  image: "fsg-Tile-image",
  overlay: "fsg-Tile-overlay",
  newDot: "fsg-Tile-newDot",
  actions: "fsg-Tile-actions"
} as const;

export interface TileProps {
  media: Readable<Media>;
  aspectRatio: number | undefined;
  tileSize: Readable<Size>;
  objectFit: Readable<ObjectFit>;
  actions: readonly Node[];
  isNew?: boolean;
  dimmed?: Readable<boolean>;
  resolvePlaceholderUrl: (media: Media) => string;
  observeActive: (element: Element, onActiveChange: (active: boolean) => void) => () => void;
  bindThumbnail: (thumbnailBinding: {
    readonly canvas: HTMLCanvasElement;
    readonly request: Readable<{ readonly media: Media; readonly tileWidth: number; readonly objectFit: ObjectFit }>;
    readonly active: Readable<boolean>;
    onDraw: () => void;
    onClear: () => void;
  }) => () => void;
  href?: string;
  onPlainClick: () => boolean;
  onCtrlClick?: () => void;
}

interface PlaceholderElements {
  readonly root: HTMLElement;
  readonly placeholder: HTMLImageElement;
  readonly placeholderLoading: Signal<boolean>;
}

export function Tile(props: TileProps): HTMLElement {
  const { media, aspectRatio, tileSize, objectFit, actions, isNew = false, dimmed, resolvePlaceholderUrl, href, onPlainClick, onCtrlClick } = props;
  const active = new Signal(false);
  const placeholder = <img className={TileClass.placeholder} decoding="async" alt="" /> as HTMLImageElement;
  const canvas = <canvas className={TileClass.image} hidden /> as HTMLCanvasElement;
  const plainPress = new PlainPress(onPlainClick);
  const link =
    <a
      className={TileClass.link}
      target="_blank"
      onPointerdown={event => plainPress.press(event)}
      onClick={event => handleClick(event, () => plainPress.release(), onCtrlClick)}
    >
      {placeholder}{canvas}
    </a> as HTMLAnchorElement;
  const root = (
    <div className={TileClass.root} dataset={{ mediaKind: computed(() => media.value.kind), dimmed: computed(() => String(dimmed?.value ?? false)) }}>
      {link}
      <div className={TileClass.overlay}>
        {isNew && <span className={TileClass.newDot} role="img" aria-label="New" />}
        <div className={TileClass.actions}>{actions}</div>
      </div>
    </div>
  );

  setTileAspectRatio(root, aspectRatio);
  onCleanup(props.observeActive(root, isActive => {
    active.value = isActive;
  }));

  if (href !== undefined) {
    setHrefOnInteraction(link, href);
  }

  const placeholderUrl = computed(() => (hasMedia(media.value) ? resolvePlaceholderUrl(media.value) : undefined));
  const placeholderLoading = new Signal(false);
  const thumbnailDrawn = new Signal(false);

  effect(() => {
    const currentPlaceholderUrl = placeholderUrl.value;

    if (currentPlaceholderUrl !== undefined) {
      showPlaceholder({ root, placeholder, placeholderLoading }, currentPlaceholderUrl);
    }
  });
  effect(() => {
    placeholder.hidden = placeholderLoading.value || thumbnailDrawn.value;
  });
  onCleanup(props.bindThumbnail({
    canvas,
    request: computed(() => ({ media: media.value, tileWidth: tileSize.value.width, objectFit: objectFit.value })),
    active,
    onDraw: () => {
      thumbnailDrawn.value = true;
    },
    onClear: () => {
      thumbnailDrawn.value = false;
    }
  }));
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

function showPlaceholder({ root, placeholder, placeholderLoading }: PlaceholderElements, url: string): void {
  const takeShapeFromPlaceholder = (): void => setTileAspectRatio(root, readAspectRatio({
    width: placeholder.naturalWidth, height: placeholder.naturalHeight
  }));

  placeholder.src = url;

  if (placeholder.complete) {
    takeShapeFromPlaceholder();
  } else {
    placeholderLoading.value = true;
    placeholder.addEventListener("load", () => {
      takeShapeFromPlaceholder();
      placeholderLoading.value = false;
    }, { once: true });
  }
}
