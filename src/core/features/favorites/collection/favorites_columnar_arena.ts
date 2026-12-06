import { FavoritesPostTable } from "@/core/features/favorites/collection/favorites_post_table";
import { Media } from "@/core/domain/media/media";
import { Metric } from "@/core/domain/search/metric";
import { Post } from "@/core/domain/post/post";
import { StringInterner } from "@/core/utils/string/string_interner";
import { StringListColumn } from "@/core/features/favorites/collection/string_list_column";

export class FavoritesColumnarArena {
  private count = 0;
  private readonly postTable = new FavoritesPostTable();
  private readonly stringListColumn: StringListColumn;
  private readonly newSlots = new Set<number>();

  constructor(stringInterner: StringInterner) {
    this.stringListColumn = new StringListColumn(stringInterner);
  }

  public allocate(): number {
    const slot = this.count;

    this.count += 1;
    return slot;
  }

  public write(slot: number, post: Post): void {
    this.postTable.write(slot, post);
    this.stringListColumn.write(slot, post.tags.split(" "));
  }

  public compact(): void {
    this.postTable.trim(this.count);
    this.stringListColumn.trim(this.count);
    this.stringListColumn.compact();
  }

  public getPost(slot: number): Post {
    return { ...this.postTable.getTaglessPost(slot), tags: this.stringListColumn.read(slot).join(" ") };
  }

  public getNumericId(slot: number): number {
    return this.postTable.getNumericId(slot);
  }

  public getRatingBit(slot: number): number {
    return this.postTable.getRatingBit(slot);
  }

  public getStatusBit(slot: number): number {
    return this.postTable.getStatusBit(slot);
  }

  public getMetric(slot: number, metric: Metric): number {
    return this.postTable.getMetric(slot, metric);
  }

  public getAspectRatio(slot: number): number | undefined {
    return this.postTable.getAspectRatio(slot);
  }

  public getMedia(slot: number): Media {
    return this.postTable.getMedia(slot);
  }

  public getTags(slot: number): ReadonlySet<string> {
    const tags = new Set(this.stringListColumn.read(slot));

    tags.delete("");
    return tags;
  }

  public isNew(slot: number): boolean {
    return this.newSlots.has(slot);
  }

  public markNew(slot: number): void {
    this.newSlots.add(slot);
  }
}
