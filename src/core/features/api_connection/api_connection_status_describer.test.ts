import { describe, expect, test } from "vitest";
import { describeApiConnectionStatus } from "@/core/features/api_connection/api_connection_status_describer";

describe("describeApiConnectionStatus", () => {
  test("describes a connection in progress", () => {
    expect(describeApiConnectionStatus({ kind: "busy" })).toBe("Connecting…");
  });

  test("explains each failure reason", () => {
    expect([
      describeApiConnectionStatus({ kind: "failed", reason: "loggedOut" }),
      describeApiConnectionStatus({ kind: "failed", reason: "rejected" })
    ]).toEqual(["Log in to Rule34 first.", "Key rejected."]);
  });

  test("returns nothing while off or connected", () => {
    expect([describeApiConnectionStatus({ kind: "off" }), describeApiConnectionStatus({ kind: "on" })]).toEqual(["", ""]);
  });
});
