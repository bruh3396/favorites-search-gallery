import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { MobilePostListApiTile } from "@/core/app/post_list/mobile/settings/mobile_post_list_api_tile";
import { Signal } from "@/core/utils/reactive/signal";

type Status = ApiConnection["status"]["value"];

describe("MobilePostListApiTile", () => {
  test.each([
    [{ kind: "off" }, "API: Off"],
    [{ kind: "busy" }, "API: Connecting"],
    [{ kind: "on" }, "API: On"],
    [{ kind: "failed", reason: "rejected" }, "API: Off"]
  ] as const)("names the connection's state for %o", (status, label) => {
    const { result } = render(document, () => <MobilePostListApiTile status={new Signal<Status>(status)} openApiView={vi.fn()} />);

    expect((result as HTMLElement).getAttribute("aria-label")).toBe(label);
  });

  test("opens the API view when tapped", () => {
    const openApiView = vi.fn();
    const { result } = render(document, () => <MobilePostListApiTile status={new Signal<Status>({ kind: "off" })} openApiView={openApiView} />);

    (result as HTMLElement).click();
    expect(openApiView).toHaveBeenCalledOnce();
  });
});
