import { describe, expect, test } from "vitest";
import { Rule34CdnError } from "@/adapters/rule34_cdn/client/rule34_cdn_error";

describe("Rule34CdnError", () => {
  test("names itself", () => {
    expect(new Rule34CdnError("http").name).toBe("Rule34CdnError");
  });
});
