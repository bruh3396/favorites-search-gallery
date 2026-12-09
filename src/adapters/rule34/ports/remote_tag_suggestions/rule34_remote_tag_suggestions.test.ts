import { describe, expect, test, vi } from "vitest";
import { Rule34RemoteTagSuggestions } from "@/adapters/rule34/ports/remote_tag_suggestions/rule34_remote_tag_suggestions";

describe("Rule34RemoteTagSuggestions", () => {
  test("asks the site's autocomplete for the prefix and reads its suggestions", async() => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(Response.json([{ label: "solo (5)", value: "solo", type: "general" }])));

    expect(await new Rule34RemoteTagSuggestions({ fetch }).fetch("so")).toEqual([{ tagName: "solo", postCount: 5, tagCategory: "general" }]);
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("q")).toBe("so");
  });
});
