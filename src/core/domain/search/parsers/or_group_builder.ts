import { SearchExpressionOperator } from "@/core/domain/search/parsers/search_expression_operator";

export function buildOrGroup(terms: readonly string[]): string {
  const { open, or, close } = SearchExpressionOperator;
  return terms.length <= 1 ? terms.join("") : `${open} ${terms.join(` ${or} `)} ${close}`;
}
