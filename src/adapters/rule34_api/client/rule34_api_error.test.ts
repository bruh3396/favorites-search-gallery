import { describe, expect, test } from "vitest";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";

describe("Rule34ApiError", () => {
  test("names itself", () => {
    expect(new Rule34ApiError("rejected").name).toBe("Rule34ApiError");
  });
});
