import { PostListApiView, PostListApiViewClass } from "@/core/app/post_list/desktop/overlay/dock/post_list_api_view";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import POST_LIST_API_VIEW_CSS from "@/core/app/post_list/desktop/overlay/dock/post_list_api_view.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

type Status = ApiConnection["status"]["value"];

interface Setup {
  element: HTMLElement;
  field: HTMLInputElement;
  status: Signal<Status>;
  connect: (pastedText: string) => void;
  connectAutomatically: () => void;
  disconnect: () => void;
  close: () => void;
}

const API_CREDENTIALS = "&api_key=abc123&user_id=7";

function setup(initialStatus: Status = { kind: "off" }): Setup {
  const options = {
    status: new Signal<Status>(initialStatus),
    connect: vi.fn(),
    connectAutomatically: vi.fn(),
    disconnect: vi.fn(),
    close: vi.fn()
  };
  const { result: element } = render(document, () => <PostListApiView {...options} accountOptionsUrl="#account-options" />);

  document.body.append(element);
  return { ...options, element, field: element.querySelector("input")! };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return [...element.querySelectorAll("button")].find(button => button.getAttribute("aria-label") === label || button.textContent === label)!;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function readStatusText(element: HTMLElement): string {
  return element.querySelector("[role=status]")!.textContent!;
}

function paste(field: HTMLInputElement, text: string): Event {
  const event = new Event("paste", { bubbles: true, cancelable: true });

  Object.assign(event, { clipboardData: { getData: (): string => text } });
  field.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("PostListApiView", () => {
  test("connects with pasted text instead of inserting it", () => {
    const { field, connect } = setup();
    const event = paste(field, API_CREDENTIALS);

    expect(connect).toHaveBeenCalledExactlyOnceWith(API_CREDENTIALS);
    expect(event.defaultPrevented).toBe(true);
  });

  test("connects automatically with its button", () => {
    const { element, connectAutomatically } = setup();

    findButton(element, "Connect Automatically").click();
    expect(connectAutomatically).toHaveBeenCalledOnce();
  });

  test("locks the automatic button while connecting", () => {
    expect(findButton(setup({ kind: "busy" }).element, "Connect Automatically").disabled).toBe(true);
  });

  test("connects with nothing when the paste carries no text", () => {
    const { field, connect } = setup();
    const event = new Event("paste", { bubbles: true, cancelable: true });

    field.dispatchEvent(event);
    expect(connect).toHaveBeenCalledExactlyOnceWith("");
  });

  test("ignores Enter while composing and other keys", () => {
    const { field, connect } = setup();

    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(connect).not.toHaveBeenCalled();
  });

  test("connects with typed text on Enter", () => {
    const { field, connect } = setup();

    field.value = API_CREDENTIALS;
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(connect).toHaveBeenCalledExactlyOnceWith(API_CREDENTIALS);
  });

  test("shows the steps to find credentials while off, linking to the Account Options page", () => {
    const { element, status } = setup();
    const steps = element.querySelector("ol")!;
    const wasShownWhileOff = isShown(steps);

    status.value = { kind: "failed", reason: "rejected" };
    expect([wasShownWhileOff, isShown(steps), steps.querySelector("a")!.getAttribute("href")]).toEqual([true, false, "#account-options"]);
  });

  test("locks the field while connecting and says so", () => {
    const { element, field } = setup({ kind: "busy" });

    expect([field.disabled, readStatusText(element)]).toEqual([true, "Connecting…"]);
  });

  test.each([
    ["unreachable", "Couldn't reach Rule34. Try again."],
    ["loggedOut", "Log in to Rule34 first."],
    ["unrecognized", "No API key found. Copy the whole API Access Credentials box."],
    ["missingKey", "No key yet. Tick Generate New Key, then copy again."],
    ["rejected", "Key rejected."]
  ] as const)("says why connecting failed as %s, marking the field invalid", (reason, message) => {
    const { element, field } = setup({ kind: "failed", reason });

    expect([readStatusText(element), field.getAttribute("aria-invalid")]).toEqual([message, "true"]);
  });

  test("shows only the connection and a way to disconnect while on", () => {
    const { element, field, disconnect } = setup({ kind: "on" });

    findButton(element, "Disconnect").click();
    expect([isShown(field), isShown(element.querySelector(`.${PostListApiViewClass.connected}`)!)]).toEqual([false, true]);
    expect(disconnect).toHaveBeenCalledOnce();
  });

  test("closes with the settings button", () => {
    const { element, close } = setup();

    findButton(element, "Settings").click();
    expect(close).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListApiViewClass, POST_LIST_API_VIEW_CSS);
  });
});
