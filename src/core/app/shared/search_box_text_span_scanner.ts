import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { scanSearchSyntax } from "@/core/domain/search/syntax/scanners/search_syntax_scanner";

export function scanSearchBoxTextSpans(query: string): readonly SearchBoxTextSpan[] {
  return scanSearchSyntax(query).flatMap(({ start, end, depth, matchedStart }) => (
    depth === 0 ? [] : [{ start, end, tone: depth - 1, matchedStart }]
  ));
}
