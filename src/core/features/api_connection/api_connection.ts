import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { RemoteApiAccess } from "@/core/boundary/ports/remote_api_access/remote_api_access";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { StoredValue } from "@/core/utils/storage/stored_value";

export interface ApiConnectionDependencies {
  apiCredentials: StoredValue<string>;
  remoteApiAccess: RemoteApiAccess;
  remotePages: Pick<RemotePages, "fetchApiCredentials">;
}

type Status =
  | { readonly kind: "off" }
  | { readonly kind: "busy" }
  | { readonly kind: "on" }
  | { readonly kind: "failed"; readonly reason: "unreachable" | "loggedOut" | "unrecognized" | "missingKey" | "rejected" };

type FailureReason = Extract<Status, { kind: "failed" }>["reason"];

type ObtainApiCredentials = () => Promise<string | undefined>;

export interface ApiConnection {
  readonly status: Readable<Status>;
  readonly connectable: Readable<boolean>;
  connect(pastedText: string): Promise<void>;
  connectAutomatically(): Promise<void>;
  disconnect(): void;
}

export function createApiConnection({ apiCredentials, remoteApiAccess, remotePages }: ApiConnectionDependencies): ApiConnection {
  const attemptStatus = new Signal<Extract<Status, { kind: "busy" | "failed" }> | undefined>(undefined);
  const status = computed((): Status => {
    const currentAttemptStatus = attemptStatus.value;

    if (currentAttemptStatus !== undefined) {
      return currentAttemptStatus;
    }
    return { kind: apiCredentials.value === "" ? "off" : "on" };
  });
  let attemptCount = 0;

  const verify = async(obtainApiCredentials: ObtainApiCredentials): Promise<{ verdict: "accepted" | FailureReason; obtainedApiCredentials: string }> => {
    const obtainedApiCredentials = await obtainApiCredentials();

    if (obtainedApiCredentials === undefined) {
      return { verdict: "loggedOut", obtainedApiCredentials: "" };
    }
    return { verdict: await remoteApiAccess.verify(obtainedApiCredentials), obtainedApiCredentials };
  };
  const attempt = async(obtainApiCredentials: ObtainApiCredentials): Promise<void> => {
    attemptCount += 1;
    const currentAttempt = attemptCount;

    attemptStatus.value = { kind: "busy" };
    const { verdict, obtainedApiCredentials } = await verify(obtainApiCredentials)
      .catch(() => ({ verdict: "unreachable" as const, obtainedApiCredentials: "" }));

    if (currentAttempt !== attemptCount) {
      return;
    }

    if (verdict === "accepted") {
      apiCredentials.set(obtainedApiCredentials);
      attemptStatus.value = undefined;
    } else {
      attemptStatus.value = { kind: "failed", reason: verdict };
    }
  };
  return {
    status,
    connectable: computed(() => {
      const { kind } = status.value;
      return kind !== "on" && kind !== "busy";
    }),
    connect: (pastedText: string): Promise<void> => attempt(() => Promise.resolve(pastedText.trim())),
    connectAutomatically: (): Promise<void> => attempt(() => remotePages.fetchApiCredentials()),
    disconnect: (): void => {
      attemptCount += 1;
      apiCredentials.set("");
      attemptStatus.value = undefined;
    }
  };
}
