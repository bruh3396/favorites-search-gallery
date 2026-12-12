import { ApiConnection, createApiConnection } from "@/core/features/api_connection/api_connection";
import { Mock, describe, expect, test, vi } from "vitest";
import { RemoteApiAccess } from "@/core/boundary/ports/remote_api_access/remote_api_access";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";

type Verify = Mock<RemoteApiAccess["verify"]>;
type Verdict = Awaited<ReturnType<RemoteApiAccess["verify"]>>;
type FetchApiCredentials = Mock<RemotePages["fetchApiCredentials"]>;

interface Setup {
  apiConnection: ApiConnection;
  apiCredentials: StoredValue<string>;
  verify: Verify;
}

const API_CREDENTIALS = "&api_key=abc123&user_id=7";
const OTHER_API_CREDENTIALS = "&api_key=def456&user_id=7";

function setup(
  storedCredentials = "",
  verify: Verify = vi.fn(() => Promise.resolve<Verdict>("accepted")),
  fetchApiCredentials: FetchApiCredentials = vi.fn(() => Promise.resolve<string | undefined>(API_CREDENTIALS))
): Setup {
  const apiCredentials = createStoredValue(storedCredentials);
  const apiConnection = createApiConnection({ apiCredentials, remoteApiAccess: { verify }, remotePages: { fetchApiCredentials } });
  return { apiConnection, apiCredentials, verify };
}

function createPendingVerify(): { verify: Verify; answer: (index: number, verdict: Verdict) => Promise<void> } {
  const resolvers: ((verdict: Verdict) => void)[] = [];
  const verify: Verify = vi.fn(() => new Promise<Verdict>(resolve => resolvers.push(resolve)));
  return {
    verify,
    answer: async(index, verdict): Promise<void> => {
      await flushMicrotasks();
      resolvers[index](verdict);
    }
  };
}

describe("createApiConnection", () => {
  test("reports off with no stored credentials", () => {
    expect(setup().apiConnection.status.peek()).toEqual({ kind: "off" });
  });

  test("reports on with stored credentials, without checking them", () => {
    const { apiConnection, verify } = setup(API_CREDENTIALS);

    expect(apiConnection.status.peek()).toEqual({ kind: "on" });
    expect(verify).not.toHaveBeenCalled();
  });

  test("turns off when the stored credentials are cleared", () => {
    const { apiConnection, apiCredentials } = setup(API_CREDENTIALS);

    apiCredentials.set("");
    expect(apiConnection.status.peek()).toEqual({ kind: "off" });
  });

  test("offers connecting unless on or connecting", async() => {
    const { verify, answer } = createPendingVerify();
    const { apiConnection, apiCredentials } = setup("", verify);
    const readings = [apiConnection.connectable.peek()];
    const connection = apiConnection.connect(API_CREDENTIALS);

    readings.push(apiConnection.connectable.peek());
    await answer(0, "accepted");
    await connection;
    readings.push(apiConnection.connectable.peek());
    apiCredentials.set("");
    readings.push(apiConnection.connectable.peek());
    expect(readings).toEqual([true, false, false, true]);
  });

  describe("connect", () => {
    test("reports busy while the pasted credentials are checked", () => {
      const { apiConnection } = setup("", createPendingVerify().verify);

      apiConnection.connect(API_CREDENTIALS).catch(console.error);
      expect(apiConnection.status.peek()).toEqual({ kind: "busy" });
    });

    test("stores accepted credentials without surrounding whitespace and turns on", async() => {
      const { apiConnection, apiCredentials, verify } = setup();

      await apiConnection.connect(`  ${API_CREDENTIALS}\n`);
      expect(verify).toHaveBeenCalledWith(API_CREDENTIALS);
      expect(apiCredentials.peek()).toBe(API_CREDENTIALS);
      expect(apiConnection.status.peek()).toEqual({ kind: "on" });
    });

    test.each(["rejected", "unrecognized", "missingKey"] as const)("fails with %s credentials and stores nothing", async verdict => {
      const { apiConnection, apiCredentials } = setup("", vi.fn(() => Promise.resolve<Verdict>(verdict)));

      await apiConnection.connect(API_CREDENTIALS);
      expect(apiCredentials.peek()).toBe("");
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: verdict });
    });

    test("fails as unreachable when the check throws", async() => {
      const { apiConnection } = setup("", vi.fn(() => Promise.reject(new Error("offline"))));

      await apiConnection.connect(API_CREDENTIALS);
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: "unreachable" });
    });

    test("ignores the answer to an earlier paste", async() => {
      const { verify, answer } = createPendingVerify();
      const { apiConnection, apiCredentials } = setup("", verify);
      const firstConnection = apiConnection.connect(API_CREDENTIALS);
      const secondConnection = apiConnection.connect(OTHER_API_CREDENTIALS);

      await answer(1, "rejected");
      await secondConnection;
      await answer(0, "accepted");
      await firstConnection;
      expect(apiCredentials.peek()).toBe("");
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: "rejected" });
    });
  });

  describe("connectAutomatically", () => {
    test("stores the fetched credentials once checked and turns on", async() => {
      const { apiConnection, apiCredentials, verify } = setup();

      await apiConnection.connectAutomatically();
      expect(verify).toHaveBeenCalledWith(API_CREDENTIALS);
      expect(apiCredentials.peek()).toBe(API_CREDENTIALS);
      expect(apiConnection.status.peek()).toEqual({ kind: "on" });
    });

    test("fails as logged out when no credentials can be fetched, without checking", async() => {
      const { apiConnection, verify } = setup("", undefined, vi.fn(() => Promise.resolve<string | undefined>(undefined)));

      await apiConnection.connectAutomatically();
      expect(verify).not.toHaveBeenCalled();
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: "loggedOut" });
    });

    test("fails as unreachable when fetching throws", async() => {
      const { apiConnection } = setup("", undefined, vi.fn(() => Promise.reject(new Error("offline"))));

      await apiConnection.connectAutomatically();
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: "unreachable" });
    });

    test("fails with rejected credentials and stores nothing", async() => {
      const { apiConnection, apiCredentials } = setup("", vi.fn(() => Promise.resolve<Verdict>("rejected")));

      await apiConnection.connectAutomatically();
      expect(apiCredentials.peek()).toBe("");
      expect(apiConnection.status.peek()).toEqual({ kind: "failed", reason: "rejected" });
    });
  });

  describe("disconnect", () => {
    test("clears the stored credentials and turns off", () => {
      const { apiConnection, apiCredentials } = setup(API_CREDENTIALS);

      apiConnection.disconnect();
      expect(apiCredentials.peek()).toBe("");
      expect(apiConnection.status.peek()).toEqual({ kind: "off" });
    });

    test("ignores the answer to a paste still being checked", async() => {
      const { verify, answer } = createPendingVerify();
      const { apiConnection, apiCredentials } = setup("", verify);
      const connection = apiConnection.connect(API_CREDENTIALS);

      apiConnection.disconnect();
      await answer(0, "accepted");
      await connection;
      expect(apiCredentials.peek()).toBe("");
      expect(apiConnection.status.peek()).toEqual({ kind: "off" });
    });
  });
});
