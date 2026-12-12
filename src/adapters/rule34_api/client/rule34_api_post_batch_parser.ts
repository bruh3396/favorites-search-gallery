import { MediaMinter } from "@/core/domain/media/media_minter";
import { NO_MEDIA } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Rating } from "@/core/domain/post/rating";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch";
import { removeExtraWhitespace } from "@/core/utils/string/string_utilities";

const MISSING_AUTHENTICATION_MESSAGE = "Missing authentication";
const RATING_BY_CODE: ReadonlyMap<string, Rating> = new Map([["e", "explicit"], ["q", "questionable"], ["s", "safe"]]);

export function parseRule34ApiPostBatch(xml: string, mintMedia: MediaMinter): Rule34ApiPostBatch {
  const root = new DOMParser().parseFromString(xml, "text/xml").documentElement;

  if (root.nodeName === "error" && root.textContent.startsWith(MISSING_AUTHENTICATION_MESSAGE)) {
    throw new Rule34ApiError("rejected");
  }
  const count = Number(root.getAttribute("count"));

  if (root.nodeName !== "posts" || !root.hasAttribute("count") || !Number.isInteger(count)) {
    throw new Rule34ApiError("malformed");
  }
  return { posts: [...root.getElementsByTagName("post")].map(postElement => parsePost(postElement, mintMedia)), count };
}

function parsePost(postElement: Element, mintMedia: MediaMinter): Post {
  const readNumberAttribute = (name: string): number => Number(postElement.getAttribute(name) ?? 0) || 0;
  const tags = removeExtraWhitespace(postElement.getAttribute("tags") ?? "");
  const previewWidth = readNumberAttribute("preview_width");
  const previewHeight = readNumberAttribute("preview_height");
  return {
    ...(previewWidth > 0 && previewHeight > 0 ? { previewAspectRatio: previewWidth / previewHeight } : {}),
    id: postElement.getAttribute("id") ?? "",
    tags,
    width: readNumberAttribute("width"),
    height: readNumberAttribute("height"),
    score: readNumberAttribute("score"),
    rating: RATING_BY_CODE.get(postElement.getAttribute("rating") ?? "") ?? "explicit",
    changedAt: 0,
    durationSeconds: 0,
    status: postElement.getAttribute("status") === "deleted" ? "deleted" : "active",
    media: mintMedia({ url: postElement.getAttribute("file_url") ?? "", tags }) ?? NO_MEDIA
  };
}
