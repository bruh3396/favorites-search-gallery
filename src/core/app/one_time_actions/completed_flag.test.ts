import { describe, expect, test } from "vitest";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { OneTimeAction } from "@/core/app/one_time_actions/one_time_action";
import { createCompletedFlag } from "@/core/app/one_time_actions/completed_flag";

function createCompletedOneTimeActions(storedOneTimeActions: readonly OneTimeAction[]): KeyedStoredValue<readonly OneTimeAction[]> {
  return new KeyedStoredValue<readonly OneTimeAction[]>(
    { key: "completedOneTimeActions", defaultValue: storedOneTimeActions },
    { storedValueStorage: new MemoryLocalKeyedValues() }
  );
}

describe("createCompletedFlag", () => {
  test("reads false for an action not yet completed", () => {
    expect(createCompletedFlag(createCompletedOneTimeActions([]), "welcome").value).toBe(false);
  });

  test("reads true for a completed action", () => {
    expect(createCompletedFlag(createCompletedOneTimeActions(["welcome"]), "welcome").value).toBe(true);
  });

  test("reads only its own action", () => {
    expect(createCompletedFlag(createCompletedOneTimeActions(["sampleSnippets"]), "welcome").value).toBe(false);
  });

  test("records an action as completed, keeping the others", () => {
    const completedOneTimeActions = createCompletedOneTimeActions(["sampleSnippets"]);

    createCompletedFlag(completedOneTimeActions, "welcome").set(true);

    expect(completedOneTimeActions.value).toEqual(["sampleSnippets", "welcome"]);
  });

  test("records an action only once", () => {
    const completedOneTimeActions = createCompletedOneTimeActions(["welcome"]);

    createCompletedFlag(completedOneTimeActions, "welcome").set(true);

    expect(completedOneTimeActions.value).toEqual(["welcome"]);
  });

  test("forgets a completed action", () => {
    const completedOneTimeActions = createCompletedOneTimeActions(["sampleSnippets", "welcome"]);

    createCompletedFlag(completedOneTimeActions, "welcome").set(false);

    expect(completedOneTimeActions.value).toEqual(["sampleSnippets"]);
  });
});
