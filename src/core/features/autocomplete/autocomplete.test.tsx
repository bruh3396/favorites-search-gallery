import { Autocomplete, DEFAULT_AUTOCOMPLETE_CONFIGURATION } from "@/core/features/autocomplete/autocomplete";
import { describe, expect, test, vi } from "vitest";
import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";
import { Suggestion } from "@/core/ui/components/shared/suggestion_list/suggestion";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const WORDS = ["cat", "cat_ears", "cats", "score:", "(cat"];

interface Setup {
  autocomplete: Autocomplete;
  suggest: (prefix: string) => readonly Suggestion[];
  textEdits: TextEdit[];
}

function setup(): Setup {
  const suggest = vi.fn((prefix: string) => WORDS.filter(word => word.startsWith(prefix)).map(text => ({ text })));
  const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });
  const textEdits: TextEdit[] = [];

  autocomplete.textEdits.on(textEdit => textEdits.push(textEdit));
  return { autocomplete, suggest, textEdits };
}

function type(autocomplete: Autocomplete, query: string): void {
  autocomplete.update(query, query.length);
}

function press(autocomplete: Autocomplete, key: string, modifiers: KeyboardEventInit = {}): boolean {
  return autocomplete.handleKey(new KeyboardEvent("keydown", { key, ...modifiers }));
}

function listTexts(autocomplete: Autocomplete): string[] {
  return autocomplete.suggestions.value.map(suggestion => suggestion.text);
}

describe("Autocomplete", () => {
  describe("update", () => {
    test("suggests for the word at the caret", () => {
      const { autocomplete } = setup();

      autocomplete.update("dog ca fox", 6);
      expect(listTexts(autocomplete)).toEqual(["cat", "cat_ears", "cats"]);
    });

    test("lists each suggester's suggestions in suggester order", () => {
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
        suggesters: [{ suggest: (): Suggestion[] => [{ text: "cat" }] }, { suggest: (): Suggestion[] => [{ text: "cab" }] }]
      });

      type(autocomplete, "ca");
      expect(listTexts(autocomplete)).toEqual(["cat", "cab"]);
    });

    test("adds a late suggester's suggestions once they arrive, keeping suggester order", async() => {
      const late = Promise.withResolvers<Suggestion[]>();
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
        suggesters: [{ suggest: (): Promise<Suggestion[]> => late.promise }, { suggest: (): Suggestion[] => [{ text: "cab" }] }]
      });

      type(autocomplete, "ca");
      expect(listTexts(autocomplete)).toEqual(["cab"]);
      late.resolve([{ text: "cat" }]);
      await flushMicrotasks();
      expect(listTexts(autocomplete)).toEqual(["cat", "cab"]);
    });

    test.each([
      ["the word changed", (autocomplete: Autocomplete): void => type(autocomplete, "cab")],
      ["the list closed", (autocomplete: Autocomplete): void => autocomplete.close()]
    ])("drops late suggestions once %s", async(_, moveOn) => {
      const late = Promise.withResolvers<Suggestion[]>();
      const suggest = (prefix: string): Promise<Suggestion[]> | Suggestion[] => (prefix === "ca" ? late.promise : []);
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });

      type(autocomplete, "ca");
      moveOn(autocomplete);
      late.resolve([{ text: "cat" }]);
      await flushMicrotasks();
      expect(listTexts(autocomplete)).toEqual([]);
    });

    test("keeps a late suggester's previous suggestions that still match while its next ones are on the way", async() => {
      const late = Promise.withResolvers<Suggestion[]>();
      const suggest = (prefix: string): Promise<Suggestion[]> | Suggestion[] => (prefix === "c" ? [{ text: "cat" }, { text: "cow" }] : late.promise);
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });

      type(autocomplete, "c");
      type(autocomplete, "ca");
      const waitingTexts = listTexts(autocomplete);

      late.resolve([{ text: "cat" }, { text: "cab" }]);
      await flushMicrotasks();
      expect([waitingTexts, listTexts(autocomplete)]).toEqual([["cat"], ["cat", "cab"]]);
    });

    test("tells kept suggestions how much of them is now typed", () => {
      const suggest = (prefix: string): Promise<Suggestion[]> | Suggestion[] => (prefix === "c" ? [{ text: "cat" }] : new Promise(() => undefined));
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });

      type(autocomplete, "c");
      type(autocomplete, "ca");
      expect(autocomplete.suggestions.value.map(suggestion => suggestion.matchedLength)).toEqual([2]);
    });

    test.each([
      ["the list closed", (autocomplete: Autocomplete): void => autocomplete.close()],
      ["the word was cleared", (autocomplete: Autocomplete): void => type(autocomplete, "")]
    ])("keeps no previous suggestions once %s", (_, moveOn) => {
      const suggest = (prefix: string): Promise<Suggestion[]> | Suggestion[] => (prefix === "c" ? [{ text: "cat" }] : new Promise(() => undefined));
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });

      type(autocomplete, "c");
      moveOn(autocomplete);
      type(autocomplete, "ca");
      expect(listTexts(autocomplete)).toEqual([]);
    });

    test("drops a late suggester's kept suggestions when it fails", async() => {
      const late = Promise.withResolvers<Suggestion[]>();
      const suggest = (prefix: string): Promise<Suggestion[]> | Suggestion[] => (prefix === "c" ? [{ text: "cat" }] : late.promise);
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });

      type(autocomplete, "c");
      type(autocomplete, "ca");
      late.reject(new Error("offline"));
      await flushMicrotasks();
      expect(listTexts(autocomplete)).toEqual([]);
    });

    test("keeps the other suggestions when a late suggester fails", async() => {
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
        suggesters: [{ suggest: (): Promise<Suggestion[]> => Promise.reject(new Error("offline")) }, { suggest: (): Suggestion[] => [{ text: "cab" }] }]
      });

      type(autocomplete, "ca");
      await flushMicrotasks();
      expect(listTexts(autocomplete)).toEqual(["cab"]);
    });

    test("suggests after a negation", () => {
      const { autocomplete } = setup();

      type(autocomplete, "-sc");
      expect(listTexts(autocomplete)).toEqual(["score:"]);
    });

    test("suggests after a leading wildcard", () => {
      const { autocomplete } = setup();

      type(autocomplete, "*sc");
      expect(listTexts(autocomplete)).toEqual(["score:"]);
    });

    test("tells each row how much of it was typed", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      expect(autocomplete.suggestions.value.map(suggestion => suggestion.matchedLength)).toEqual([2, 2, 2]);
    });

    test("ignores the case of the typed word", () => {
      const { autocomplete } = setup();

      type(autocomplete, "SC");
      expect(listTexts(autocomplete)).toEqual(["score:"]);
    });

    test("keeps a suggestion equal to the typed word", () => {
      const { autocomplete } = setup();

      type(autocomplete, "cat");
      expect(listTexts(autocomplete)).toEqual(["cat", "cat_ears", "cats"]);
    });

    test.each(["ca*", "*cat*", "**cat", "*", "(", ")", "~", "-(", "-"])("suggests nothing for %s", word => {
      const { autocomplete, suggest } = setup();

      type(autocomplete, word);
      expect([listTexts(autocomplete), vi.mocked(suggest).mock.calls]).toEqual([[], []]);
    });

    test("suggests nothing when a wildcard follows the caret", () => {
      const { autocomplete } = setup();

      autocomplete.update("ca*", 2);
      expect(listTexts(autocomplete)).toEqual([]);
    });

    test("clears the list once the word is gone", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      type(autocomplete, "ca ");
      expect(listTexts(autocomplete)).toEqual([]);
    });

    test("clears the highlight while typing", () => {
      const { autocomplete } = setup();

      type(autocomplete, "c");
      press(autocomplete, "ArrowDown");
      type(autocomplete, "ca");
      expect(autocomplete.highlightedIndex.value).toBeNull();
    });
  });

  describe("close", () => {
    test("clears the list and the highlight", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowDown");
      autocomplete.close();
      expect([listTexts(autocomplete), autocomplete.highlightedIndex.value]).toEqual([[], null]);
    });

    test("leaves nothing to accept", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      autocomplete.close();
      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([]);
    });
  });

  describe("handleKey", () => {
    test("moves the highlight with the arrows, wrapping both ways", () => {
      const { autocomplete } = setup();
      const highlightedIndices: (number | null)[] = [];

      type(autocomplete, "ca");

      for (const key of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp"]) {
        expect(press(autocomplete, key)).toBe(true);
        highlightedIndices.push(autocomplete.highlightedIndex.value);
      }
      expect(highlightedIndices).toEqual([1, 2, 0, 2]);
    });

    test("swaps the arrows for a list that opens upward, so ↑ moves away from the field", () => {
      const autocomplete = new Autocomplete({ direction: "up" }, {
        suggesters: [{ suggest: (): Suggestion[] => [{ text: "cat" }, { text: "cab" }, { text: "cap" }] }]
      });
      const highlightedIndices: (number | null)[] = [];

      type(autocomplete, "ca");

      for (const key of ["ArrowUp", "ArrowUp", "ArrowDown"]) {
        press(autocomplete, key);
        highlightedIndices.push(autocomplete.highlightedIndex.value);
      }
      expect(highlightedIndices).toEqual([1, 2, 1]);
    });

    test("starts past the first row on ArrowDown, since that row already shows as Tab's pick", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowDown");
      expect(autocomplete.highlightedIndex.value).toBe(1);
    });

    test("starts from the last row on ArrowUp", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowUp");
      expect(autocomplete.highlightedIndex.value).toBe(2);
    });

    test("accepts the first row on Tab with nothing highlighted", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "dog ca");
      expect([press(autocomplete, "Tab"), textEdits]).toEqual([true, [{ start: 4, end: 6, text: "cat" }]]);
    });

    test("accepts the highlighted row on Tab", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowDown");
      press(autocomplete, "Tab");
      expect(textEdits).toEqual([{ start: 0, end: 2, text: "cat_ears" }]);
    });

    test("leaves Enter to the search box with nothing highlighted", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, "Enter"), textEdits]).toEqual([false, []]);
    });

    test("accepts the highlighted row on Enter", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowUp");
      expect([press(autocomplete, "Enter"), textEdits]).toEqual([true, [{ start: 0, end: 2, text: "cats" }]]);
    });

    test("closes on Escape, taking the key", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, "Escape"), listTexts(autocomplete)]).toEqual([true, []]);
    });

    test.each(["ArrowLeft", "ArrowRight", "Home", "End"])("closes on %s, leaving the caret to move", key => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, key), listTexts(autocomplete)]).toEqual([false, []]);
    });

    test("leaves other keys alone", () => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, "a"), listTexts(autocomplete)]).toEqual([false, ["cat", "cat_ears", "cats"]]);
    });

    test.each(["ArrowDown", "ArrowUp", "Tab", "Enter", "Escape"])("leaves %s alone with an empty list", key => {
      expect(press(setup().autocomplete, key)).toBe(false);
    });

    test.each([{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }])("leaves Tab alone with %o", modifiers => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, "Tab", modifiers), textEdits]).toEqual([false, []]);
    });

    test("accepts the wildcard form of the first row on Shift+Tab", () => {
      const suggest = (): AutocompleteSuggestion[] => [{ text: "cat", acceptedText: "cat ", wildcardText: "*cat* " }];
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, { suggesters: [{ suggest }] });
      const textEdits: TextEdit[] = [];

      autocomplete.textEdits.on(textEdit => textEdits.push(textEdit));
      type(autocomplete, "-ca");
      expect([press(autocomplete, "Tab", { shiftKey: true }), textEdits]).toEqual([true, [{ start: 1, end: 3, text: "*cat* " }]]);
    });

    test("accepts the highlighted row on Shift+Tab", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      press(autocomplete, "ArrowDown");
      press(autocomplete, "Tab", { shiftKey: true });
      expect(textEdits).toEqual([{ start: 0, end: 2, text: "cat_ears" }]);
    });

    test("tells the suggestion it was accepted on Shift+Tab", () => {
      const onAccept = vi.fn();
      const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
        suggesters: [{ suggest: (): Suggestion[] => [{ text: "no ai", onAccept }] }]
      });

      type(autocomplete, "no");
      press(autocomplete, "Tab", { shiftKey: true });
      expect(onAccept).toHaveBeenCalledOnce();
    });

    test("leaves Shift+Tab alone with an empty list", () => {
      expect(press(setup().autocomplete, "Tab", { shiftKey: true })).toBe(false);
    });

    test.each(["ArrowDown", "Enter", "Escape"])("leaves Shift+%s alone", key => {
      const { autocomplete } = setup();

      type(autocomplete, "ca");
      expect([press(autocomplete, key, { shiftKey: true }), listTexts(autocomplete)]).toEqual([false, ["cat", "cat_ears", "cats"]]);
    });
  });

  describe("accept", () => {
    test("replaces the whole word around the caret", () => {
      const { autocomplete, textEdits } = setup();

      autocomplete.update("dog cax fox", 6);
      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([{ start: 4, end: 7, text: "cat" }]);
    });

    test("keeps a negation", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "-ca");
      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([{ start: 1, end: 3, text: "cat" }]);
    });

    test("keeps a leading wildcard", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "*ca");
      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([{ start: 1, end: 3, text: "cat" }]);
    });

    test("inserts a suggestion's accepted text", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "ca");
      autocomplete.accept({ text: "cat", acceptedText: "cat " });
      expect(textEdits).toEqual([{ start: 0, end: 2, text: "cat " }]);
    });

    test("tells an accepted suggestion it was accepted, after inserting it", () => {
      const { autocomplete, textEdits } = setup();
      const insertedTexts: string[] = [];

      type(autocomplete, "ca");
      autocomplete.accept({ text: "cat", onAccept: () => insertedTexts.push(...textEdits.map(textEdit => textEdit.text)) });
      expect(insertedTexts).toEqual(["cat"]);
    });

    test("does not tell a suggestion accepted without a word at the caret", () => {
      const { autocomplete } = setup();
      const onAccept = vi.fn();

      type(autocomplete, "dog ");
      autocomplete.accept({ text: "cat", onAccept });
      expect(onAccept).not.toHaveBeenCalled();
    });

    test("does nothing without a word at the caret", () => {
      const { autocomplete, textEdits } = setup();

      type(autocomplete, "dog ");
      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([]);
    });

    test("does nothing before the first update", () => {
      const { autocomplete, textEdits } = setup();

      autocomplete.accept({ text: "cat" });
      expect(textEdits).toEqual([]);
    });
  });
});
