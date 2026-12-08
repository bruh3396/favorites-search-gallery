import { Emitter } from "@/core/utils/reactive/emitter";
import { Fact } from "@/core/utils/reactive/fact";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface TagCategoryLibraryDependencies {
  localTagCategories: LocalTagCategories;
  remoteTagDictionary: RemoteTagDictionary;
  remoteTagCategories?: RemoteTagCategories;
}

export class TagCategoryLibrary {
  private readonly storedTagCategories = new Map<string, TagCategory>();
  private readonly fetchedTagCategoryLookup = new Signal<TagCategoryLookup>(() => undefined);
  private readonly remoteSettled = new Milestone();
  private readonly storedSettled = new Milestone();
  private readonly requestedTagNames = new Set<string>();
  readonly #loaded = new Milestone();
  readonly #saved = new Emitter<readonly string[]>();

  constructor(private readonly dependencies: TagCategoryLibraryDependencies) { }

  public get loaded(): Fact {
    return this.#loaded;
  }

  public get saved(): Occurrence<readonly string[]> {
    return this.#saved;
  }

  public readonly get: TagCategoryLookup = tagName => this.fetchedTagCategoryLookup.value(tagName) ?? this.storedTagCategories.get(tagName);

  public async fetchRemote(): Promise<void> {
    try {
      this.fetchedTagCategoryLookup.value = await this.dependencies.remoteTagDictionary.fetch();
    } finally {
      this.settle(this.remoteSettled);
    }
  }

  public async loadStored(): Promise<void> {
    try {
      for (const [tagName, tagCategory] of await this.dependencies.localTagCategories.getAll()) {
        if (!this.storedTagCategories.has(tagName)) {
          this.storedTagCategories.set(tagName, tagCategory);
        }
      }
    } finally {
      this.settle(this.storedSettled);
    }
  }

  public async getMany(tagNames: readonly string[]): Promise<ReadonlyMap<string, TagCategory>> {
    await this.#loaded.wait();
    return new Map(tagNames.flatMap(tagName => {
      const tagCategory = this.get(tagName);
      return tagCategory === undefined ? [] : [[tagName, tagCategory] as const];
    }));
  }

  public async fetchMissing(tagNames: readonly string[]): Promise<void> {
    const { remoteTagCategories } = this.dependencies;
    const missingTagNames = tagNames.filter(tagName => this.get(tagName) === undefined && !this.requestedTagNames.has(tagName));

    if (remoteTagCategories === undefined || missingTagNames.length === 0) {
      return;
    }
    missingTagNames.forEach(tagName => this.requestedTagNames.add(tagName));
    await this.save(await remoteTagCategories.fetch(missingTagNames));
  }

  public async save(tagCategories: ReadonlyMap<string, TagCategory>): Promise<void> {
    const previousTagCategories = new Map([...tagCategories.keys()].map(tagName => [tagName, this.get(tagName) ?? "general"]));

    tagCategories.forEach((tagCategory, tagName) => this.storedTagCategories.set(tagName, tagCategory));
    const changedTagNames = [...previousTagCategories]
      .filter(([tagName, previousTagCategory]) => this.get(tagName) !== previousTagCategory)
      .map(([tagName]) => tagName);

    if (changedTagNames.length > 0) {
      this.#saved.emit(changedTagNames);
    }
    await this.remoteSettled.wait();
    const unlistedTagCategories = new Map([...tagCategories].filter(([tagName]) => this.fetchedTagCategoryLookup.value(tagName) === undefined));

    if (unlistedTagCategories.size > 0) {
      await this.dependencies.localTagCategories.setMany(unlistedTagCategories);
    }
  }

  private settle(sourceSettled: Milestone): void {
    if (!sourceSettled.peek()) {
      sourceSettled.reach();
    }

    if (this.remoteSettled.peek() && this.storedSettled.peek() && !this.#loaded.peek()) {
      this.#loaded.reach();
    }
  }
}
