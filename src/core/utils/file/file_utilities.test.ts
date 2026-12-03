import { describe, expect, test } from "vitest";
import { getFileExtension } from "@/core/utils/file/file_utilities";

describe("getFileExtension", () => {
  test("gives what follows the last dot", () => {
    expect(getFileExtension(new File([], "a1b2c3.tar.gz"))).toBe("gz");
  });

  test("gives nothing for a name without a dot", () => {
    expect(getFileExtension(new File([], "a1b2c3"))).toBe("");
  });

  test("gives nothing for a name that only starts with a dot", () => {
    expect(getFileExtension(new File([], ".hidden"))).toBe("");
  });
});
