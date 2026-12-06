import { Post } from "@/core/domain/post/post";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";

export function readPostAspectRatio(post: Pick<Post, "width" | "height" | "previewAspectRatio">): number | undefined {
  return readAspectRatio(post) ?? post.previewAspectRatio;
}
