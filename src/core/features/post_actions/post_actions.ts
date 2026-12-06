import { Clipboard } from "@/core/boundary/ports/clipboard/clipboard";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { MediaItem } from "@/core/domain/media/media_item";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { getFileExtension } from "@/core/utils/file/file_utilities";

export interface PostActionsDependencies {
  remoteMedia: Pick<RemoteMedia, "resolveOriginalUrl" | "fetchOriginal">;
  remotePages: Pick<RemotePages, "postUrl">;
  navigator: Pick<Navigator, "open">;
  fileSaver: Pick<FileSaver, "save">;
  clipboard: Pick<Clipboard, "write">;
  announce: (message: string) => void;
}

export class PostActions {
  constructor(private readonly dependencies: PostActionsDependencies) { }

  public openPostPage(mediaItem: MediaItem): void {
    this.dependencies.navigator.open(this.dependencies.remotePages.postUrl(mediaItem.id));
  }

  public openOriginal(mediaItem: MediaItem): void {
    this.dependencies.remoteMedia.resolveOriginalUrl(mediaItem.media)
      .then(url => this.dependencies.navigator.open(url))
      .catch(console.error);
  }

  public download(mediaItem: MediaItem): void {
    this.dependencies.remoteMedia.fetchOriginal(mediaItem.media)
      .then(file => this.dependencies.fileSaver.save(file, nameDownload(mediaItem.id, file)))
      .catch(() => this.openOriginal(mediaItem));
  }

  public copyId(mediaItem: MediaItem): void {
    this.dependencies.clipboard.write(mediaItem.id)
      .then(() => this.dependencies.announce(`Copied ID ${mediaItem.id}`))
      .catch(console.error);
  }
}

function nameDownload(postId: string, file: File): string {
  const extension = getFileExtension(file);
  return extension === "" ? postId : `${postId}.${extension}`;
}
