import { Rule34CdnFileExtension } from "@/adapters/rule34_cdn/client/rule34_cdn_file_extension";
import { readRule34CdnLocator } from "@/adapters/rule34_cdn/client/rule34_cdn_locator";

const BARE_ORIGIN = "https://rule34.xxx";
const WIMG_ORIGIN = "https://wimg.rule34.xxx";
const VIDEO_ORIGIN = "https://ahrimp4.rule34.xxx";
const CACHE_KEY_SUFFIX = "?fsg";

export const RULE34_CDN_URLS = {
  preview: (locator: string): string => {
    const { directory, stem } = readRule34CdnLocator(locator);
    return `${WIMG_ORIGIN}/thumbnails//${directory}/thumbnail_${stem}.jpg`;
  },
  file: (locator: string, rule34CdnFileExtension: Rule34CdnFileExtension): string => {
    const { directory, stem } = readRule34CdnLocator(locator);

    if (rule34CdnFileExtension === "mp4") {
      return `${VIDEO_ORIGIN}/images/${directory}/${stem}.mp4`;
    }
    // A request without a Referer makes the CDN cache a hotlink redirect under this exact URL, for everyone; the suffix avoids keys others poisoned
    return `${BARE_ORIGIN}/images/${directory}/${stem}.${rule34CdnFileExtension}${CACHE_KEY_SUFFIX}`;
  },
  wimg: (url: string): string => {
    const moved = new URL(url);

    moved.host = new URL(WIMG_ORIGIN).host;
    return moved.href;
  }
} as const;
