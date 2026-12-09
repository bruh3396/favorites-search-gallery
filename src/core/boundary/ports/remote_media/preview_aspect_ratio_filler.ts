import { Post } from "@/core/domain/post/post";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";

export async function fillPreviewAspectRatio(post: Post, remoteMedia: Pick<RemoteMedia, "probePreviewAspectRatio">): Promise<Post> {
  if (readPostAspectRatio(post) !== undefined) {
    return post;
  }
  const previewAspectRatio = await remoteMedia.probePreviewAspectRatio(post.media).catch(() => undefined);
  return previewAspectRatio === undefined ? post : { ...post, previewAspectRatio };
}
