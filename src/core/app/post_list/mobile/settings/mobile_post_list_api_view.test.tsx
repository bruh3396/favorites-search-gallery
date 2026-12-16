import { MobilePostListApiView, MobilePostListApiViewClass } from "@/core/app/post_list/mobile/settings/mobile_post_list_api_view";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import MOBILE_POST_LIST_API_VIEW_CSS from "@/core/app/post_list/mobile/settings/mobile_post_list_api_view.css?inline";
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
}

const API_CREDENTIALS = "&api_key=abc123&user_id=7";

function setup(initialStatus: Status = { kind: "off" }): Setup {
  const options = {
    status: new Signal<Status>(initialStatus),
    connect: vi.fn(),
    connectAutomatically: vi.fn(),
    disconnect: vi.fn()
  };
  const { result: element } = render(document, () => <MobilePostListApiView {...options} accountOptionsUrl="#account-options" />);

  document.body.append(element);
  return { ...options, element, field: element.querySelector("input")! };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return [...element.querySelectorAll("button")].find(button => button.getAttribute("aria-label") === label || button.textContent === label)!;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function readStatus(element: HTMLElement): HTMLElement {
  return element.querySelector("[role=status]")!;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("MobilePostListApiView", () => {
  test("connects with pasted text instead of inserting it", () => {
    const { field, connect } = setup();
    const event = new Event("paste", { bubbles: true, cancelable: true });

    Object.assign(event, { clipboardData: { getData: (): string => API_CREDENTIALS } });
    field.dispatchEvent(event);
    expect(connect).toHaveBeenCalledExactlyOnceWith(API_CREDENTIALS);
    expect(event.defaultPrevented).toBe(true);
  });

  test("connects with nothing when a paste carries no clipboard", () => {
    const { field, connect } = setup();

    field.dispatchEvent(new Event("paste", { bubbles: true, cancelable: true }));
    expect(connect).toHaveBeenCalledExactlyOnceWith("");
  });

  test("connects with typed text on Enter, not while composing", () => {
    const { field, connect } = setup();

    field.value = API_CREDENTIALS;
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(connect).toHaveBeenCalledExactlyOnceWith(API_CREDENTIALS);
  });

  test("connects automatically with its button", () => {
    const { element, connectAutomatically } = setup();

    findButton(element, "Connect Automatically").click();
    expect(connectAutomatically).toHaveBeenCalledOnce();
  });

  test("shows the steps only while off, linking to the Account Options page, and no status", () => {
    const { element, status } = setup();
    const steps = element.querySelector("ol")!;
    const shownWhileOff = [isShown(steps), isShown(readStatus(element))];

    status.value = { kind: "failed", reason: "rejected" };
    expect([shownWhileOff, isShown(steps), steps.querySelector("a")!.getAttribute("href")]).toEqual([[true, false], false, "#account-options"]);
  });

  test("locks the field and button while connecting and says so", () => {
    const { element, field } = setup({ kind: "busy" });

    expect([field.disabled, findButton(element, "Connect Automatically").disabled, readStatus(element).textContent]).toEqual([true, true, "Connecting…"]);
  });

  test("says why connecting failed, marking the field invalid", () => {
    const { element, field } = setup({ kind: "failed", reason: "loggedOut" });

    expect([readStatus(element).textContent, field.getAttribute("aria-invalid")]).toEqual(["Log in to Rule34 first.", "true"]);
  });

  test("shows only the connection and a way to disconnect while on", () => {
    const { element, field, disconnect } = setup({ kind: "on" });

    findButton(element, "Disconnect").click();
    expect([isShown(field), isShown(element.querySelector(`.${MobilePostListApiViewClass.connected}`)!)]).toEqual([false, true]);
    expect(disconnect).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobilePostListApiViewClass, MOBILE_POST_LIST_API_VIEW_CSS);
  });
});
