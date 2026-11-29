import { MockInstance, afterEach, describe, expect, test, vi } from "vitest";
import { startBlobWorker } from "@/adapters/browser/worker/worker_utilities";

const SCRIPT = "self.postMessage(1);";
const SCRIPT_URL = "blob:script";

interface Setup {
  createObjectURL: MockInstance<typeof URL.createObjectURL>;
  revokeObjectURL: MockInstance<typeof URL.revokeObjectURL>;
}

function setup(): Setup {
  return {
    createObjectURL: vi.spyOn(URL, "createObjectURL").mockReturnValue(SCRIPT_URL),
    revokeObjectURL: vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)
  };
}

describe("startBlobWorker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test("starts a worker running the script and frees its URL", async() => {
    const { createObjectURL, revokeObjectURL } = setup();
    const Worker = vi.fn(function Worker(this: { url: string }, url: string) {
      this.url = url;
    });

    vi.stubGlobal("Worker", Worker);
    const worker = startBlobWorker(SCRIPT) as unknown as { url: string };
    const blob = createObjectURL.mock.calls[0][0] as Blob;

    expect([worker.url, await blob.text(), blob.type, revokeObjectURL.mock.calls]).toEqual([SCRIPT_URL, SCRIPT, "text/javascript", [[SCRIPT_URL]]]);
  });

  test("frees the script's URL when the worker can't start", () => {
    const { revokeObjectURL } = setup();

    vi.stubGlobal("Worker", class {
      constructor() {
        throw new Error("Blocked by Content Security Policy");
      }
    });
    expect(() => startBlobWorker(SCRIPT)).toThrow("Blocked by Content Security Policy");
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(SCRIPT_URL);
  });
});
