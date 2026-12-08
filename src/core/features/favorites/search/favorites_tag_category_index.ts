import { Signal, batch } from "@/core/utils/reactive/signal";
import { Fact } from "@/core/utils/reactive/fact";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface FavoritesTagCategoryIndexDependencies {
  tagCategoryLookup: TagCategoryLookup;
  tagCategoriesLoaded: Fact;
  tagCategoriesSaved: Occurrence<readonly string[]>;
  stringInterner: StringInterner;
  favoritesSearchIndex: Pick<FavoritesSearchIndex, "getAllTags" | "populated" | "rebuilt" | "indexed">;
}

const EMPTY_TAGS: ReadonlySet<string> = new Set();

export class FavoritesTagCategoryIndex {
  private readonly tagsByCategory = new Map<TagCategory, Set<string>>();
  readonly #revision = new Signal(0);
  readonly #populated = new Milestone();

  constructor(private readonly dependencies: FavoritesTagCategoryIndexDependencies) { }

  public get populated(): Fact {
    return this.#populated;
  }

  public async load(): Promise<void> {
    const { tagCategoriesLoaded, tagCategoriesSaved, favoritesSearchIndex } = this.dependencies;

    await Promise.all([tagCategoriesLoaded.wait(), favoritesSearchIndex.populated.wait()]);
    batch(() => {
      this.rebuild();
      this.#populated.reach();
    });
    favoritesSearchIndex.rebuilt.on(() => this.rebuild());
    favoritesSearchIndex.indexed.on(favorites => this.add(favorites.flatMap(favorite => [...favorite.tags])));
    tagCategoriesSaved.on(tags => this.add(tags));
  }

  public getTagsInCategory(tagCategory: TagCategory): ReadonlySet<string> {
    void this.#revision.value;
    return this.tagsByCategory.get(tagCategory) ?? EMPTY_TAGS;
  }

  private rebuild(): void {
    this.tagsByCategory.clear();

    for (const tag of this.dependencies.favoritesSearchIndex.getAllTags()) {
      this.place(tag);
    }
    this.#revision.value += 1;
  }

  private add(tags: Iterable<string>): void {
    let hasPlacedTag = false;

    for (const tag of tags) {
      hasPlacedTag = this.place(tag) || hasPlacedTag;
    }

    if (hasPlacedTag) {
      this.#revision.value += 1;
    }
  }

  private place(tag: string): boolean {
    const tagCategory = this.dependencies.tagCategoryLookup(tag);

    if (tagCategory === undefined || tagCategory === "general") {
      return false;
    }
    const categoryTags = this.tagsOf(tagCategory);

    if (categoryTags.has(tag)) {
      return false;
    }
    categoryTags.add(this.dependencies.stringInterner.intern(tag));
    return true;
  }

  private tagsOf(tagCategory: TagCategory): Set<string> {
    let categoryTags = this.tagsByCategory.get(tagCategory);

    if (categoryTags === undefined) {
      categoryTags = new Set();
      this.tagsByCategory.set(tagCategory, categoryTags);
    }
    return categoryTags;
  }
}
