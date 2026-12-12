import { describe, expect, test } from "vitest";
import { PostListUnavailableError } from "@/core/boundary/ports/remote_post_list/post_list_unavailable_error";

describe("PostListUnavailableError", () => {
  test("names itself and says the source can't serve the list", () => {
    const postListUnavailableError = new PostListUnavailableError();

    expect(postListUnavailableError).toBeInstanceOf(Error);
    expect(postListUnavailableError.name).toBe("PostListUnavailableError");
    expect(postListUnavailableError.message).toBe("The post list is unavailable from this source");
  });
});
