import { TagDictionary } from "@/core/domain/tag/tag_dictionary";

export interface RemoteTagDictionary {
  fetch: () => Promise<TagDictionary>;
}
