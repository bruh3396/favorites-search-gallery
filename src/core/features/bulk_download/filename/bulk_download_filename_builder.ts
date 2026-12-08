import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { compareStrings } from "@/core/utils/string/string_utilities";

export interface BulkDownloadFilenameBuilderConfiguration {
  readonly bulkDownloadFilenameCategories: ReadonlySet<BulkDownloadFilenameCategory>;
}

export interface BulkDownloadFilenameBuilderDependencies {
  tagCategoryLookup: TagCategoryLookup;
}

const MAX_BULK_DOWNLOAD_FILENAME_LENGTH = 200;
const QUALIFIED_TAG_NAME = /^(.+)_\([^()]*\)$/u;

export class BulkDownloadFilenameBuilder {
  constructor(
    private readonly configuration: BulkDownloadFilenameBuilderConfiguration,
    private readonly dependencies: BulkDownloadFilenameBuilderDependencies
  ) { }

  public build({ id, tags }: Pick<TaggedMediaItem, "id" | "tags">, extension: string): string {
    const idSuffix = extension === "" ? id : `${id}.${extension}`;
    const tagPrefix = fitTagNames(this.chooseTagNames(tags), MAX_BULK_DOWNLOAD_FILENAME_LENGTH - ` - ${idSuffix}`.length);
    return tagPrefix === "" ? idSuffix : `${tagPrefix} - ${idSuffix}`;
  }

  private chooseTagNames(tags: ReadonlySet<string>): string[] {
    const { tagCategoryLookup } = this.dependencies;
    const tagNames = [...tags];
    const chosenTagNames = BULK_DOWNLOAD_FILENAME_CATEGORIES
      .filter(bulkDownloadFilenameCategory => this.configuration.bulkDownloadFilenameCategories.has(bulkDownloadFilenameCategory))
      .flatMap(bulkDownloadFilenameCategory => toFilenameTagNames(tagNames.filter(tagName => tagCategoryLookup(tagName) === bulkDownloadFilenameCategory)));
    return [...new Set(chosenTagNames)];
  }
}

function toFilenameTagNames(tagNames: readonly string[]): string[] {
  const presentTagNames = new Set(tagNames);
  return tagNames
    .filter(tagName => !presentTagNames.has(QUALIFIED_TAG_NAME.exec(tagName)?.[1] ?? ""))
    .map(foldToFilenameAscii)
    .filter(tagName => tagName !== "")
    .sort(compareStrings);
}

function fitTagNames(tagNames: readonly string[], maxLength: number): string {
  let tagPrefix = "";

  for (const tagName of tagNames) {
    const extendedTagPrefix = tagPrefix === "" ? tagName : `${tagPrefix} ${tagName}`;

    if (extendedTagPrefix.length > maxLength) {
      break;
    }
    tagPrefix = extendedTagPrefix;
  }

  if (tagPrefix === "" && tagNames.length > 0) {
    return trimFilenameEdges(tagNames[0].slice(0, maxLength));
  }
  return tagPrefix;
}

function foldToFilenameAscii(tagName: string): string {
  const foldedTagName = tagName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^ -~]|[<>:"/\\|?*]/gu, "_")
    .replace(/_+/gu, "_");
  return trimFilenameEdges(foldedTagName);
}

function trimFilenameEdges(text: string): string {
  return text.replace(/^[_.]+|[_.]+$/gu, "");
}
