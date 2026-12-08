import { camelToKebabCase, capitalize, compareStrings, computeTrigrams, containsEverySearchWord, copyString, describeCount, escapeParentheses, isEmptyString, isOnlyDigits, listPrefixes, listSubstrings, removeExtraWhitespace, removeLeadingModifiers, removeNonNumericCharacters, replaceSpacesWithUnderscores, selectPluralForm, snakeToCamelCase, splitSearchWords, toLowerUnderscored } from "@/core/utils/string/string_utilities";
import { describe, expect, test } from "vitest";

describe("toLowerUnderscored", () => {
  test("lowercases", () => {
    expect(toLowerUnderscored("Fruits")).toBe("fruits");
  });

  test("replaces spaces with underscores", () => {
    expect(toLowerUnderscored("my fruits")).toBe("my_fruits");
  });

  test("collapses repeated whitespace before replacing", () => {
    expect(toLowerUnderscored("  my   fruits  ")).toBe("my_fruits");
  });

  test("leaves an already underscored name alone", () => {
    expect(toLowerUnderscored("my_fruits")).toBe("my_fruits");
  });
});

describe("removeExtraWhitespace", () => {
  test("keeps an empty string", () => {
    expect(removeExtraWhitespace("")).toBe("");
  });

  test("empties a string of only spaces", () => {
    expect(removeExtraWhitespace("                      ")).toBe("");
  });

  test("empties a single space", () => {
    expect(removeExtraWhitespace(" ")).toBe("");
  });

  test("keeps a single word", () => {
    expect(removeExtraWhitespace("hello")).toBe("hello");
  });

  test("collapses multiple spaces", () => {
    expect(removeExtraWhitespace("hello     world")).toBe("hello world");
  });

  test("trims leading and trailing spaces", () => {
    expect(removeExtraWhitespace("   hello world   ")).toBe("hello world");
  });

  test("replaces newlines with a space", () => {
    expect(removeExtraWhitespace("remove extra\n\n\n\nwhitespace")).toBe("remove extra whitespace");
  });
});

describe("escapeParentheses", () => {
  test("keeps an empty string", () => {
    expect(escapeParentheses("")).toBe("");
  });

  test("escapes one parenthesis", () => {
    expect(escapeParentheses("(")).toBe("\\(");
  });

  test("escapes a pair of parentheses", () => {
    expect(escapeParentheses("()")).toBe("\\(\\)");
  });

  test("escapes multiple parentheses", () => {
    expect(escapeParentheses("(a)(b)(c)")).toBe("\\(a\\)\\(b\\)\\(c\\)");
  });

  test("escapes parentheses around text", () => {
    expect(escapeParentheses("a(b)c")).toBe("a\\(b\\)c");
  });

  test("escapes back-to-back parentheses", () => {
    expect(escapeParentheses("()()")).toBe("\\(\\)\\(\\)");
  });
});

describe("removeNonNumericCharacters", () => {
  test("keeps an empty string", () => {
    expect(removeNonNumericCharacters("")).toBe("");
  });

  test("removes every letter", () => {
    expect(removeNonNumericCharacters("abc")).toBe("");
  });

  test("keeps only numbers", () => {
    expect(removeNonNumericCharacters("123")).toBe("123");
  });

  test("keeps the numbers among letters", () => {
    expect(removeNonNumericCharacters("abc123")).toBe("123");
  });

  test("keeps the numbers among symbols", () => {
    expect(removeNonNumericCharacters("P12304")).toBe("12304");
    expect(removeNonNumericCharacters("_!@0#$%^1^&*()2(?:<")).toBe("012");
  });
});

describe("capitalize", () => {
  test("keeps an empty string", () => {
    expect(capitalize("")).toBe("");
  });

  test("capitalizes a single character", () => {
    expect(capitalize("a")).toBe("A");
    expect(capitalize("A")).toBe("A");
  });

  test("capitalizes a word", () => {
    expect(capitalize("hello")).toBe("Hello");
    expect(capitalize("Hello")).toBe("Hello");
    expect(capitalize("World")).toBe("World");
  });

  test("capitalizes only the first word of a sentence", () => {
    expect(capitalize("hello world")).toBe("Hello world");
    expect(capitalize("Hello world")).toBe("Hello world");
    expect(capitalize("hello World")).toBe("Hello World");
  });
});

describe("removeLeadingModifiers", () => {
  test("keeps an empty string", () => {
    expect(removeLeadingModifiers("")).toBe("");
  });

  test("keeps a tag without a hyphen", () => {
    expect(removeLeadingModifiers("apple")).toBe("apple");
    expect(removeLeadingModifiers("banana")).toBe("banana");
  });

  test("removes one leading hyphen", () => {
    expect(removeLeadingModifiers("-apple")).toBe("apple");
    expect(removeLeadingModifiers("-banana")).toBe("banana");
  });

  test("removes multiple leading hyphens", () => {
    expect(removeLeadingModifiers("---apple")).toBe("apple");
    expect(removeLeadingModifiers("--banana")).toBe("banana");
  });
});

describe("replaceSpacesWithUnderscores", () => {
  test("replaces every space with an underscore", () => {
    expect(replaceSpacesWithUnderscores("apple banana cherry")).toBe("apple_banana_cherry");
    expect(replaceSpacesWithUnderscores("apple")).toBe("apple");
    expect(replaceSpacesWithUnderscores("apple banana")).toBe("apple_banana");
    expect(replaceSpacesWithUnderscores("apple_banana_cherry")).toBe("apple_banana_cherry");
  });
});

describe("compareStrings", () => {
  test("returns -1 when the first string sorts first", () => {
    expect(compareStrings("apple", "banana")).toBe(-1);
  });

  test("returns 1 when the first string sorts last", () => {
    expect(compareStrings("banana", "apple")).toBe(1);
  });

  test("returns 0 for equal strings", () => {
    expect(compareStrings("apple", "apple")).toBe(0);
  });

  test("sorts a prefix first", () => {
    expect(compareStrings("app", "apple")).toBe(-1);
  });

  test("orders by code unit, not locale", () => {
    expect(compareStrings("Z", "a")).toBe(-1);
  });

  test("sorts an array", () => {
    expect(["c", "a", "b", "a"].sort(compareStrings)).toEqual(["a", "a", "b", "c"]);
  });
});

describe("snakeToCamelCase", () => {
  test("keeps an empty string", () => {
    expect(snakeToCamelCase("")).toBe("");
  });

  test("keeps a single word", () => {
    expect(snakeToCamelCase("surface")).toBe("surface");
  });

  test("joins multiple words in camel case", () => {
    expect(snakeToCamelCase("theme_surface_raised")).toBe("themeSurfaceRaised");
  });

  test("keeps an underscore before a non-lowercase character", () => {
    expect(snakeToCamelCase("a_1_B")).toBe("a_1_B");
  });

  test("keeps a trailing underscore", () => {
    expect(snakeToCamelCase("surface_")).toBe("surface_");
  });
});

describe("copyString", () => {
  test("copies an empty string", () => {
    expect(copyString("")).toBe("");
  });

  test("returns a string equal to the original", () => {
    expect(copyString("baldurs_gate")).toBe("baldurs_gate");
  });

  test("preserves surrogate pairs", () => {
    expect(copyString("a😀b")).toBe("a😀b");
  });
});

describe("camelToKebabCase", () => {
  test("keeps an empty string", () => {
    expect(camelToKebabCase("")).toBe("");
  });

  test("keeps a single word", () => {
    expect(camelToKebabCase("surface")).toBe("surface");
  });

  test("hyphenates two words", () => {
    expect(camelToKebabCase("surfaceSunken")).toBe("surface-sunken");
  });

  test("hyphenates three words", () => {
    expect(camelToKebabCase("themeSurfaceRaised")).toBe("theme-surface-raised");
  });

  test("prefixes a hyphen for a leading uppercase letter", () => {
    expect(camelToKebabCase("ThemeSurface")).toBe("-theme-surface");
  });

  test("hyphenates each consecutive uppercase letter", () => {
    expect(camelToKebabCase("ariaHTML")).toBe("aria-h-t-m-l");
  });
});

describe("selectPluralForm", () => {
  const forms = { one: "post", other: "posts" };

  test("selects the singular for one and minus one", () => {
    expect([selectPluralForm(1, forms), selectPluralForm(-1, forms)]).toEqual(["post", "post"]);
  });

  test("selects the plural for zero, many and fractions", () => {
    expect([0, 2, 1.5].map(count => selectPluralForm(count, forms))).toEqual(["posts", "posts", "posts"]);
  });
});

describe("describeCount", () => {
  const forms = { one: "post", other: "posts" };

  test("pairs the count with its form", () => {
    expect(describeCount(1, forms)).toBe("1 post");
    expect(describeCount(0, forms)).toBe("0 posts");
  });

  test("formats the count for the locale", () => {
    expect(describeCount(1_200, forms)).toBe(`${(1_200).toLocaleString()} posts`);
  });
});

describe("isEmptyString", () => {
  test("returns true for an empty string", () => {
    expect(isEmptyString("")).toBe(true);
  });

  test("returns true for a single space", () => {
    expect(isEmptyString(" ")).toBe(true);
  });

  test("returns true for multiple spaces", () => {
    expect(isEmptyString("   ")).toBe(true);
  });

  test("returns false for a non-space character", () => {
    expect(isEmptyString("a")).toBe(false);
  });

  test("returns false for a word", () => {
    expect(isEmptyString("apple")).toBe(false);
  });

  test("returns false for a sentence", () => {
    expect(isEmptyString("apple pie")).toBe(false);
  });

  test("returns true for a tab", () => {
    expect(isEmptyString("\t")).toBe(true);
  });

  test("returns true for a newline", () => {
    expect(isEmptyString("\n")).toBe(true);
  });
});

describe("computeTrigrams", () => {
  test("returns nothing for an empty string", () => {
    expect(computeTrigrams("")).toEqual([]);
  });

  test("returns nothing for fewer than three characters", () => {
    expect(computeTrigrams("ab")).toEqual([]);
  });

  test("returns the string itself for exactly three characters", () => {
    expect(computeTrigrams("fig")).toEqual(["fig"]);
  });

  test("slides a three-character window across the string", () => {
    expect(computeTrigrams("banana")).toEqual(["ban", "ana", "nan", "ana"]);
  });
});

describe("isOnlyDigits", () => {
  test("returns false for an empty string", () => {
    expect(isOnlyDigits("")).toBe(false);
  });

  test("returns true for only digits", () => {
    expect(isOnlyDigits("123")).toBe(true);
    expect(isOnlyDigits("1849202")).toBe(true);
    expect(isOnlyDigits("1234567890")).toBe(true);
  });

  test("returns false for letters and digits", () => {
    expect(isOnlyDigits("123abc")).toBe(false);
    expect(isOnlyDigits("abc123")).toBe(false);
    expect(isOnlyDigits("1a2b3c")).toBe(false);
  });

  test("returns false for special characters", () => {
    expect(isOnlyDigits("123!@#")).toBe(false);
    expect(isOnlyDigits("!@#123")).toBe(false);
    expect(isOnlyDigits("1!2@3#")).toBe(false);
  });
});

describe("listPrefixes", () => {
  test("lists every prefix from shortest to whole", () => {
    expect(listPrefixes("abc")).toStrictEqual(["a", "ab", "abc"]);
  });

  test("returns nothing for an empty word", () => {
    expect(listPrefixes("")).toStrictEqual([]);
  });
});

describe("splitSearchWords", () => {
  test("lowercases the words, dropping every run of whitespace", () => {
    expect(splitSearchWords("  Tile\tSIZE \n increase ")).toEqual(["tile", "size", "increase"]);
  });

  test("returns nothing for blank text", () => {
    expect(splitSearchWords("   ")).toEqual([]);
  });
});

describe("containsEverySearchWord", () => {
  test("finds every word in any order and any case, inside other words", () => {
    expect(containsEverySearchWord("Increase Tile Size", ["size", "til"])).toBe(true);
  });

  test("rejects text missing one of the words", () => {
    expect(containsEverySearchWord("Increase Tile Size", ["size", "page"])).toBe(false);
  });

  test("accepts any text when there are no words", () => {
    expect(containsEverySearchWord("Increase Tile Size", [])).toBe(true);
  });
});

describe("listSubstrings", () => {
  test("lists every contiguous substring", () => {
    expect(listSubstrings("abc").toSorted()).toStrictEqual(["a", "ab", "abc", "b", "bc", "c"]);
  });
});
