import { Media, NO_MEDIA } from "@/core/domain/media/media";
import { describe, expect, test } from "vitest";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { parseRule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch_parser";

const MINTED_MEDIA: Media = { kind: "video", locator: "850/bbb.mp4" };
const XML_HEADER = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>";
const POST_ELEMENT = [
  "<post id=\"19617264\" width=\"720\" height=\"1280\" score=\"7\" rating=\"q\" status=\"active\"",
  " tags=\" 1girls  animated video \" file_url=\"https://api-cdn-mp4.rule34.xxx/images/850/bbb.mp4\"",
  " preview_width=\"150\" preview_height=\"100\" change=\"1797026727\"/>"
].join("");

function mintMedia({ url }: { url: string; tags: string }): Media | null {
  return url.endsWith("/images/850/bbb.mp4") ? MINTED_MEDIA : null;
}

function parse(body: string): ReturnType<typeof parseRule34ApiPostBatch> {
  return parseRule34ApiPostBatch(`${XML_HEADER}${body}`, mintMedia);
}

function readErrorReason(body: string): string | undefined {
  try {
    parse(body);
  } catch (error) {
    return error instanceof Rule34ApiError ? error.reason : undefined;
  }
  return undefined;
}

describe("parseRule34ApiPostBatch", () => {
  test("reads each post with its size, score, rating, tags, media and preview shape", () => {
    expect(parse(`<posts count="132608" offset="0">${POST_ELEMENT}</posts>`)).toEqual({
      count: 132_608,
      posts: [
        {
          id: "19617264",
          width: 720,
          height: 1_280,
          score: 7,
          rating: "questionable",
          tags: "1girls animated video",
          media: MINTED_MEDIA,
          previewAspectRatio: 1.5,
          changedAt: 0,
          durationSeconds: 0,
          status: "active"
        }
      ]
    });
  });

  test("reads a batch past the end as no posts, keeping the search's count", () => {
    expect(parse("<posts count=\"40\" offset=\"1000\"></posts>")).toEqual({ count: 40, posts: [] });
  });

  test("reads a deleted post as deleted", () => {
    const [post] = parse(`<posts count="1" offset="0">${POST_ELEMENT.replace("status=\"active\"", "status=\"deleted\"")}</posts>`).posts;

    expect(post.status).toBe("deleted");
  });

  test("leaves a post without media or preview size without them", () => {
    const [post] = parse("<posts count=\"1\" offset=\"0\"><post id=\"5\" tags=\"apple\" rating=\"e\"/></posts>").posts;

    expect([post.media, post.previewAspectRatio, post.rating]).toEqual([NO_MEDIA, undefined, "explicit"]);
  });

  test("reads a post without attributes as empty, and an unreadable number as zero", () => {
    const [post] = parse("<posts count=\"1\" offset=\"0\"><post score=\"many\"/></posts>").posts;

    expect([post.id, post.tags, post.score, post.rating, post.media]).toEqual(["", "", 0, "explicit", NO_MEDIA]);
  });

  test("reads the missing authentication error as a rejected key", () => {
    expect(readErrorReason("<error>Missing authentication. Go to api.rule34.xxx for more information</error>")).toBe("rejected");
  });

  test("reads any other reply as malformed", () => {
    expect([
      readErrorReason("<error>Something else</error>"),
      readErrorReason("<posts offset=\"0\"></posts>"),
      readErrorReason("<html></html>")
    ]).toEqual(["malformed", "malformed", "malformed"]);
  });
});
