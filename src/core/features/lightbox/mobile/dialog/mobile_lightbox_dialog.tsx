import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxSwipe } from "@/core/features/lightbox/mobile/swipe/lightbox_swipe";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileLightboxDialogClass = {
  root: "fsg-MobileLightboxDialog",
  track: "fsg-MobileLightboxDialog-track",
  page: "fsg-MobileLightboxDialog-page",
  topEdge: "fsg-MobileLightboxDialog-topEdge",
  chrome: "fsg-MobileLightboxDialog-chrome",
  topBar: "fsg-MobileLightboxDialog-topBar",
  topAccessory: "fsg-MobileLightboxDialog-topAccessory",
  topStart: "fsg-MobileLightboxDialog-topStart",
  topCenter: "fsg-MobileLightboxDialog-topCenter",
  topEnd: "fsg-MobileLightboxDialog-topEnd"
} as const;

const DISMISS_SHRINK = 0.2;

export interface MobileLightboxDialogProps {
  isOpen: Readable<boolean>;
  isBare: Readable<boolean>;
  lightboxSwipe: Pick<LightboxSwipe, "offset" | "isSettling" | "dismissProgress" | "press" | "move" | "release" | "cancel">;
  pageGap: number;
  sizeObserver: SizeObserver;
  previousChild: Child;
  stageChild: Child;
  nextChild: Child;
  topEdgeChild?: Child;
  topStartChild?: Child;
  topCenterChild?: Child;
  topEndChild?: Child;
  topAccessoryChild?: Child;
  children?: Child;
  onFrameResize: (size: Size) => void;
}

export function MobileLightboxDialog(props: MobileLightboxDialogProps): HTMLElement {
  const { isOpen, isBare, lightboxSwipe, sizeObserver, onFrameResize } = props;
  const stage: HTMLElement = <div className={MobileLightboxDialogClass.page}>{props.stageChild}</div>;
  const track: HTMLElement = (
    <div className={MobileLightboxDialogClass.track} data-settling={computed(() => (lightboxSwipe.isSettling.value ? "" : null))}>
      <div className={MobileLightboxDialogClass.page} data-side="previous">{props.previousChild}</div>
      {stage}
      <div className={MobileLightboxDialogClass.page} data-side="next">{props.nextChild}</div>
    </div>
  );
  const root: HTMLElement = (
    <div
      className={MobileLightboxDialogClass.root}
      role="dialog"
      aria-label="Gallery"
      data-open={computed(() => (isOpen.value ? "" : null))}
      data-bare={computed(() => (isBare.value ? "" : null))}
      inert={computed(() => !isOpen.value)}
      aria-hidden={computed(() => (isOpen.value ? null : "true"))}
    >
      {track}
      <div className={MobileLightboxDialogClass.topEdge}>{props.topEdgeChild}</div>
      <div className={MobileLightboxDialogClass.chrome}>
        <div className={MobileLightboxDialogClass.topBar}>
          <div className={MobileLightboxDialogClass.topStart}>{props.topStartChild}</div>
          <div className={MobileLightboxDialogClass.topCenter}>{props.topCenterChild}</div>
          <div className={MobileLightboxDialogClass.topEnd}>{props.topEndChild}</div>
        </div>
        <div className={MobileLightboxDialogClass.topAccessory}>{props.topAccessoryChild}</div>
      </div>
      {props.children}
    </div>
  );
  let pointerId: number | undefined;

  root.style.setProperty("--fsg-MobileLightboxDialog-page-gap", `${props.pageGap}px`);
  track.addEventListener("pointerdown", event => {
    if (!event.isPrimary) {
      return;
    }
    pointerId = event.pointerId;
    track.setPointerCapture(event.pointerId);
    lightboxSwipe.press({ x: event.clientX, y: event.clientY });
  });
  track.addEventListener("pointermove", event => {
    if (event.pointerId === pointerId) {
      lightboxSwipe.move({ x: event.clientX, y: event.clientY });
    }
  });
  track.addEventListener("pointerup", event => {
    if (event.pointerId === pointerId) {
      pointerId = undefined;
      lightboxSwipe.release({ x: event.clientX, y: event.clientY });
    }
  });
  track.addEventListener("pointercancel", event => {
    if (event.pointerId === pointerId) {
      pointerId = undefined;
      lightboxSwipe.cancel();
    }
  });
  effect(() => {
    const { x, y } = lightboxSwipe.offset.value;
    const dismissProgress = lightboxSwipe.dismissProgress.value;

    track.style.transform = `translate3d(${x}px, 0, 0)`;
    stage.style.transform = `translate3d(0, ${y}px, 0) scale(${1 - (dismissProgress * DISMISS_SHRINK)})`;
    root.style.setProperty("--fsg-MobileLightboxDialog-dismiss-progress", String(dismissProgress));
  });
  onCleanup(sizeObserver.observe(stage, observedSize => onFrameResize(observedSize)));
  return root;
}
