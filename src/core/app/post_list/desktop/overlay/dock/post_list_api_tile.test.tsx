import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { PostListApiTile } from "@/core/app/post_list/desktop/overlay/dock/post_list_api_tile";
import { Signal } from "@/core/utils/reactive/signal";

type Status = ApiConnection["status"]["value"];

describe("PostListApiTile", () => {
  test.each([
    [{ kind: "off" }, "API: Off"],
    [{ kind: "busy" }, "API: Connecting"],
    [{ kind: "on" }, "API: On"],
    [{ kind: "failed", reason: "rejected" }, "API: Off"]
  ] as const)("names the connection's state for %o", (status, label) => {
    const { result } = render(document, () => <PostListApiTile status={new Signal<Status>(status)} openApiView={vi.fn()} />);

    expect((result as HTMLElement).getAttribute("aria-label")).toBe(label);
  });

  test("opens the API view when clicked", () => {
    const openApiView = vi.fn();
    const { result } = render(document, () => <PostListApiTile status={new Signal<Status>({ kind: "off" })} openApiView={openApiView} />);

    (result as HTMLElement).click();
    expect(openApiView).toHaveBeenCalledOnce();
  });
});
