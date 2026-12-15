import { Child, h } from "@/core/ui/h/h";
import { Readable, effect } from "@/core/utils/reactive/signal";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { LightboxMouseListeners } from "@/core/features/lightbox/desktop/commands/lightbox_mouse_listeners";
import { LightboxOverlayVisibility } from "@/core/features/lightbox/desktop/overlay/lightbox_overlay_visibility";

export const LightboxDialogClass = {
  root: "fsg-LightboxDialog"
} as const;

export interface LightboxDialogProps {
  isOpen: Readable<boolean>;
  simple: Readable<boolean>;
  detailsOpen?: Readable<boolean>;
  lightboxOverlayVisibility: Pick<LightboxOverlayVisibility, "visible" | "wake" | "leave">;
  handlers: Pick<CommandHandlers<LightboxCommand>, "close">;
  lightboxMouseListeners: LightboxMouseListeners;
  renderFrame: (onMediaFocus: () => void) => Child;
}

export function LightboxDialog(props: LightboxDialogProps): HTMLDialogElement {
  const { lightboxOverlayVisibility, handlers, simple, detailsOpen } = props;
  const focusDialog = (): void => dialog.focus({ preventScroll: true });
  const dialog = (
    <dialog
      className={LightboxDialogClass.root}
      aria-label="Gallery"
      tabIndex={-1}
      onClose={handlers.close}
      onClick={() => {
        if (dialog.open && !dialog.contains(dialog.ownerDocument.activeElement)) {
          focusDialog();
        }
      }}
      onPointermove={() => lightboxOverlayVisibility.wake()}
      onPointerleave={() => lightboxOverlayVisibility.leave()}
      {...props.lightboxMouseListeners}
    >
      {props.renderFrame(focusDialog)}
    </dialog>
  ) as HTMLDialogElement;

  effect(() => {
    if (!props.isOpen.value) {
      dialog.close();
      return;
    }
    dialog.showModal();
    focusDialog();
    lightboxOverlayVisibility.wake();
  });
  effect(() => dialog.toggleAttribute("data-idle", !lightboxOverlayVisibility.visible.value));
  effect(() => dialog.toggleAttribute("data-simple", simple.value));
  effect(() => dialog.toggleAttribute("data-details-open", !simple.value && (detailsOpen?.value ?? false)));
  return dialog;
}
