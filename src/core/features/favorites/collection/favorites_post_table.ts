import { POST_STATUSES, PostStatus } from "@/core/domain/post/post_status";
import { RATINGS, Rating } from "@/core/domain/post/rating";
import { MEDIA_KINDS } from "@/core/domain/media/media_kind";
import { Media } from "@/core/domain/media/media";
import { Metric } from "@/core/domain/search/metric";
import { Post } from "@/core/domain/post/post";
import { UnreachableError } from "@/core/utils/error/unreachable_error";
import { grow } from "@/core/utils/collection/array_utilities";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";

const INITIAL_CAPACITY = 1_024;

export class FavoritesPostTable {
  private postIds = new Uint32Array(INITIAL_CAPACITY);
  private widths = new Uint16Array(INITIAL_CAPACITY);
  private heights = new Uint16Array(INITIAL_CAPACITY);
  private scores = new Uint32Array(INITIAL_CAPACITY);
  private mediaKinds = new Uint8Array(INITIAL_CAPACITY);
  private durationSeconds = new Uint16Array(INITIAL_CAPACITY);
  private previewAspectRatios = new Float32Array(INITIAL_CAPACITY);
  private aspectRatios = new Float64Array(INITIAL_CAPACITY);
  private changedAts = new Uint32Array(INITIAL_CAPACITY);
  private ratings = new Uint8Array(INITIAL_CAPACITY);
  private statuses = new Uint8Array(INITIAL_CAPACITY);
  private mediaLocators: string[] = [];

  public write(slot: number, post: Post): void {
    this.ensureCapacity(slot + 1);
    this.postIds[slot] = parseInt(post.id, 10);
    this.widths[slot] = post.width;
    this.heights[slot] = post.height;
    this.scores[slot] = post.score;
    this.changedAts[slot] = post.changedAt;
    this.durationSeconds[slot] = post.durationSeconds ?? 0;
    this.previewAspectRatios[slot] = post.previewAspectRatio ?? 0;
    this.aspectRatios[slot] = readPostAspectRatio(post) ?? 0;
    this.ratings[slot] = RATINGS.indexOf(post.rating);
    this.statuses[slot] = POST_STATUSES.indexOf(post.status);
    this.mediaKinds[slot] = MEDIA_KINDS.indexOf(post.media.kind);
    this.mediaLocators[slot] = post.media.locator;
  }

  public getMetric(slot: number, metric: Metric): number {
    switch (metric) {
      case "id":
        return this.postIds[slot];
      case "width":
        return this.widths[slot];
      case "height":
        return this.heights[slot];
      case "score":
        return this.scores[slot];
      case "changedAt":
        return this.changedAts[slot];
      case "duration":
        return this.durationSeconds[slot];
      default:
        throw new UnreachableError(metric);
    }
  }

  public getTaglessPost(slot: number): Omit<Post, "tags"> {
    const durationSeconds = this.durationSeconds[slot];
    const previewAspectRatio = this.previewAspectRatios[slot];
    return {
      id: String(this.postIds[slot]),
      width: this.widths[slot],
      height: this.heights[slot],
      score: this.scores[slot],
      rating: this.getRating(slot),
      changedAt: this.changedAts[slot],
      media: this.getMedia(slot),
      status: this.getStatus(slot),
      ...(durationSeconds === 0 ? {} : { durationSeconds }),
      ...(previewAspectRatio === 0 ? {} : { previewAspectRatio })
    };
  }

  public getAspectRatio(slot: number): number | undefined {
    const aspectRatio = this.aspectRatios[slot];
    return aspectRatio === 0 ? undefined : aspectRatio;
  }

  public getNumericId(slot: number): number {
    return this.postIds[slot];
  }

  public getRating(slot: number): Rating {
    return RATINGS[this.ratings[slot]];
  }

  public getStatus(slot: number): PostStatus {
    return POST_STATUSES[this.statuses[slot]];
  }

  public getRatingBit(slot: number): number {
    return 1 << this.ratings[slot];
  }

  public getStatusBit(slot: number): number {
    return 1 << this.statuses[slot];
  }

  public getMedia(slot: number): Media {
    return { kind: MEDIA_KINDS[this.mediaKinds[slot]] ?? "image", locator: this.mediaLocators[slot] ?? "" };
  }

  public trim(count: number): void {
    if (count === this.postIds.length) {
      return;
    }
    this.postIds = this.postIds.slice(0, count);
    this.widths = this.widths.slice(0, count);
    this.heights = this.heights.slice(0, count);
    this.scores = this.scores.slice(0, count);
    this.mediaKinds = this.mediaKinds.slice(0, count);
    this.durationSeconds = this.durationSeconds.slice(0, count);
    this.previewAspectRatios = this.previewAspectRatios.slice(0, count);
    this.aspectRatios = this.aspectRatios.slice(0, count);
    this.changedAts = this.changedAts.slice(0, count);
    this.ratings = this.ratings.slice(0, count);
    this.statuses = this.statuses.slice(0, count);
    this.mediaLocators.length = count;
  }

  private ensureCapacity(required: number): void {
    if (required <= this.postIds.length) {
      return;
    }
    const capacity = Math.max(this.postIds.length * 2, required);

    this.postIds = grow(this.postIds, capacity);
    this.widths = grow(this.widths, capacity);
    this.heights = grow(this.heights, capacity);
    this.scores = grow(this.scores, capacity);
    this.mediaKinds = grow(this.mediaKinds, capacity);
    this.durationSeconds = grow(this.durationSeconds, capacity);
    this.previewAspectRatios = grow(this.previewAspectRatios, capacity);
    this.aspectRatios = grow(this.aspectRatios, capacity);
    this.changedAts = grow(this.changedAts, capacity);
    this.ratings = grow(this.ratings, capacity);
    this.statuses = grow(this.statuses, capacity);
  }
}
