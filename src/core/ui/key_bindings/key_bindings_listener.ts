import { KeyBindings, findCommandInKeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { CommandDefinition } from "@/core/ui/key_bindings/command_definition";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { Readable } from "@/core/utils/reactive/signal";
import { normalizeKeyPress } from "@/core/ui/key_bindings/key_press_normalizer";

export interface KeyBindingsListenerConfiguration<Command extends string> {
  readonly keyBindings: Readable<KeyBindings<Command>>;
  readonly commandDefinitionByCommand: Readonly<Record<Command, CommandDefinition>>;
}

export interface KeyBindingsListenerDependencies<Command extends string> {
  target: EventTarget;
  handlers: CommandHandlers<Command>;
  reversedHandlers?: CommandHandlers<Command>;
}

const PRESSABLE_SELECTOR = "a[href], button, summary, [role=button], [role=tab], [role=option], [role=menuitem], [role=radio], [role=checkbox], [role=switch]";

export function listenForKeyBindings<Command extends string>(
  { keyBindings, commandDefinitionByCommand }: KeyBindingsListenerConfiguration<Command>,
  { target, handlers, reversedHandlers = handlers }: KeyBindingsListenerDependencies<Command>
): () => void {
  const listener = (event: Event): void => {
    if (
      !(event instanceof KeyboardEvent) || event.defaultPrevented || isTyping(event) || isPressingControl(event) || isFromInnerDialog(event)
    ) {
      return;
    }
    const command = findCommandInKeyBindings(keyBindings.peek(), normalizeKeyPress(event));

    if (command === undefined) {
      return;
    }
    event.preventDefault();

    if (event.repeat && commandDefinitionByCommand[command].repeatable !== true) {
      return;
    }

    if (event.currentTarget instanceof HTMLElement) {
      event.currentTarget.focus({ preventScroll: true });
    }
    (event.shiftKey && commandDefinitionByCommand[command].reversible === true ? reversedHandlers : handlers)[command]();
  };

  target.addEventListener("keydown", listener);
  return () => target.removeEventListener("keydown", listener);
}

function isTyping(event: Event): boolean {
  const origin = event.composedPath()[0];
  return origin instanceof HTMLElement && (origin.isContentEditable || origin.matches("input, textarea, select"));
}

function isPressingControl(event: KeyboardEvent): boolean {
  const origin = event.composedPath()[0];
  return (event.key === "Enter" || event.key === " ") && origin instanceof HTMLElement && origin.matches(PRESSABLE_SELECTOR);
}

function isFromInnerDialog(event: Event): boolean {
  const eventTargets = event.composedPath();
  const innerEventTargets = eventTargets.slice(0, Math.max(eventTargets.findIndex(eventTarget => eventTarget === event.currentTarget), 0));
  return innerEventTargets.some(eventTarget => eventTarget instanceof HTMLDialogElement && eventTarget.open);
}
