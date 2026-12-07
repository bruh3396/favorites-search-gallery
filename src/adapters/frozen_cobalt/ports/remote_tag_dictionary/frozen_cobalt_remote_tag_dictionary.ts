import { FrozenCobaltError } from "@/adapters/frozen_cobalt/client/frozen_cobalt_error";
import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { parseFrozenCobaltTagDictionary } from "@/adapters/frozen_cobalt/wire/frozen_cobalt_tag_dictionary_parser";

export interface FrozenCobaltRemoteTagDictionaryConfiguration {
  readonly url: string;
  readonly requestTimeout: number;
}

export const DEFAULT_FROZEN_COBALT_REMOTE_TAG_DICTIONARY_CONFIGURATION: FrozenCobaltRemoteTagDictionaryConfiguration = {
  url: "https://cdn.frozencobalt.stream/tag_dictionary/tag_dictionary_v2.bin",
  requestTimeout: 30_000
};

export interface FrozenCobaltRemoteTagDictionaryDependencies {
  scheduler: Scheduler;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
}

export class FrozenCobaltRemoteTagDictionary implements RemoteTagDictionary {
  constructor(
    private readonly configuration: FrozenCobaltRemoteTagDictionaryConfiguration,
    private readonly dependencies: FrozenCobaltRemoteTagDictionaryDependencies
  ) { }

  public async fetch(): Promise<TagCategoryLookup> {
    return parseFrozenCobaltTagDictionary(await this.request());
  }

  private async request(): Promise<ArrayBuffer> {
    const abortController = new AbortController();
    const cancelTimeout = this.dependencies.scheduler.schedule(() => abortController.abort(), this.configuration.requestTimeout);

    try {
      const response = await this.dependencies.fetch(this.configuration.url, { signal: abortController.signal });

      if (!response.ok) {
        throw new FrozenCobaltError("http", { status: response.status });
      }
      return await response.arrayBuffer();
    } catch (cause) {
      if (cause instanceof FrozenCobaltError) {
        throw cause;
      }
      throw new FrozenCobaltError(abortController.signal.aborted ? "timeout" : "network", { cause });
    } finally {
      cancelTimeout();
    }
  }
}
