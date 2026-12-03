import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/bulk_download_filename_category";
import { CategorizedPost } from "@/core/domain/post/categorized_post";
import { compareStrings } from "@/core/utils/string/string_utilities";

const MAX_BULK_DOWNLOAD_FILENAME_LENGTH = 200;
const QUALIFIED_TAG_NAME = /^(.+)_\([^()]*\)$/u;

export function buildBulkDownloadFilename(
  categorizedPost: CategorizedPost,
  bulkDownloadFilenameCategories: ReadonlySet<BulkDownloadFilenameCategory>,
  extension: string
): string {
  const { post, tagCategories } = categorizedPost;
  const idPart = extension === "" ? post.id : `${post.id}.${extension}`;
  const tagNames = post.tags.split(" ").filter(tagName => tagName !== "");
  const chosenTagNames = BULK_DOWNLOAD_FILENAME_CATEGORIES
    .filter(bulkDownloadFilenameCategory => bulkDownloadFilenameCategories.has(bulkDownloadFilenameCategory))
    .flatMap(bulkDownloadFilenameCategory => listFilenameTagNames(tagNames.filter(tagName => tagCategories.get(tagName) === bulkDownloadFilenameCategory)));
  const tagPart = fitTagNames([...new Set(chosenTagNames)], MAX_BULK_DOWNLOAD_FILENAME_LENGTH - ` - ${idPart}`.length);
  return tagPart === "" ? idPart : `${tagPart} - ${idPart}`;
}

function listFilenameTagNames(tagNames: readonly string[]): string[] {
  const presentTagNames = new Set(tagNames);
  return tagNames
    .filter(tagName => !presentTagNames.has(QUALIFIED_TAG_NAME.exec(tagName)?.[1] ?? ""))
    .map(foldToFilenameAscii)
    .filter(tagName => tagName !== "")
    .sort(compareStrings);
}

function fitTagNames(tagNames: readonly string[], maxLength: number): string {
  let tagPart = "";

  for (const tagName of tagNames) {
    const extendedTagPart = tagPart === "" ? tagName : `${tagPart} ${tagName}`;

    if (extendedTagPart.length > maxLength) {
      break;
    }
    tagPart = extendedTagPart;
  }

  if (tagPart === "" && tagNames.length > 0) {
    return trimFilenameEdges(tagNames[0].slice(0, maxLength));
  }
  return tagPart;
}

function foldToFilenameAscii(tagName: string): string {
  const foldedTagName = tagName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/gu, "")
    .replace(/[^ -~]|[<>:"/\\|?*]/gu, "_")
    .replace(/_+/gu, "_");
  return trimFilenameEdges(foldedTagName);
}

function trimFilenameEdges(text: string): string {
  return text.replace(/^[_.]+|[_.]+$/gu, "");
}
