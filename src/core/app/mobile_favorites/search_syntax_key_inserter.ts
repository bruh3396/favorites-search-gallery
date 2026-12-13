type SearchSyntaxKey = "(" | ")" | "~" | "-" | "*" | ":";

const STEPPED_OVER_CLOSE_PATTERN = /^ ?\) ?/;

export function insertSearchSyntaxKey(
  text: string,
  { start, end }: { readonly start: number; readonly end: number },
  searchSyntaxKey: SearchSyntaxKey
): { readonly text: string; readonly caret: number } {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const gapBefore = before !== "" && !before.endsWith(" ") ? " " : "";
  const gapAfter = after !== "" && !after.startsWith(" ") ? " " : "";
  const steppedOverClose = searchSyntaxKey === ")" ? STEPPED_OVER_CLOSE_PATTERN.exec(after)?.[0] : undefined;

  if (searchSyntaxKey === "(") {
    return { text: `${before}${gapBefore}(  )${gapAfter}${after}`, caret: before.length + gapBefore.length + 2 };
  }

  if (steppedOverClose !== undefined) {
    const isSpaceAppended = after.length === steppedOverClose.length && !steppedOverClose.endsWith(" ");
    return { text: isSpaceAppended ? `${text} ` : text, caret: start + steppedOverClose.length + (isSpaceAppended ? 1 : 0) };
  }

  if (searchSyntaxKey === ")" || searchSyntaxKey === "~") {
    return { text: `${before}${gapBefore}${searchSyntaxKey} ${gapAfter}${after}`, caret: before.length + gapBefore.length + 2 };
  }

  if (searchSyntaxKey === "-") {
    const wordStart = before.lastIndexOf(" ") + 1;

    if (text[wordStart] === "-") {
      return { text: text.slice(0, wordStart) + text.slice(wordStart + 1), caret: start - 1 };
    }
    return { text: `${text.slice(0, wordStart)}-${text.slice(wordStart)}`, caret: start + 1 };
  }
  return { text: before + searchSyntaxKey + after, caret: start + 1 };
}
