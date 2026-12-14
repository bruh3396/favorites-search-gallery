import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";

const MIDDLE_BUTTON = 1;

type LightboxMouseCommandHandlers = Pick<CommandHandlers<LightboxCommand>, "openPostPage" | "dismiss">;

export interface LightboxMouseListeners {
  onWheel(event: WheelEvent): void;
  onMousedown(event: MouseEvent): void;
  onAuxclick(event: MouseEvent): void;
  onContextmenu(event: MouseEvent): void;
}

export function createLightboxMouseListeners(lightboxMouseCommandHandlers: LightboxMouseCommandHandlers): LightboxMouseListeners {
  return {
    onWheel: (event): void => {
      if (event.ctrlKey) {
        event.preventDefault();
      }
    },
    onMousedown: (event): void => {
      if (event.button === MIDDLE_BUTTON) {
        event.preventDefault();
      }
    },
    onAuxclick: (event): void => {
      if (event.button === MIDDLE_BUTTON) {
        event.preventDefault();
        lightboxMouseCommandHandlers.openPostPage();
      }
    },
    onContextmenu: (event): void => {
      if (event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      lightboxMouseCommandHandlers.dismiss();
    }
  };
}
