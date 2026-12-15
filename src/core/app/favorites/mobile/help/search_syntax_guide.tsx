import { CardSection } from "@/core/ui/components/mobile/card_section/card_section";
import { SearchBoxMirror } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const SearchSyntaxGuideClass = {
  root: "fsg-SearchSyntaxGuide",
  rule: "fsg-SearchSyntaxGuide-rule",
  example: "fsg-SearchSyntaxGuide-example",
  query: "fsg-SearchSyntaxGuide-query",
  caption: "fsg-SearchSyntaxGuide-caption"
} as const;

interface SyntaxRule {
  readonly query: string;
  readonly caption: string;
}

const SYNTAX_SECTIONS: readonly { readonly title: string; readonly syntaxRules: readonly SyntaxRule[] }[] = [
  { title: "Tags", syntaxRules: [{ query: "apple banana", caption: "Both" }] },
  {
    title: "Groups", syntaxRules: [
      { query: "( apple ~ banana )", caption: "Either" },
      { query: "( apple ~ ( pear kiwi ) )", caption: "Nested" }
    ]
  },
  {
    title: "Negation", syntaxRules: [
      { query: "-apple", caption: "Without" },
      { query: "-( apple ~ banana )", caption: "Neither" },
      { query: "-( apple banana )", caption: "Not Both" }
    ]
  },
  {
    title: "Wildcard", syntaxRules: [
      { query: "apple*", caption: "Starts With" },
      { query: "*apple", caption: "Ends With" },
      { query: "*apple*", caption: "Contains" },
      { query: "a*sauce", caption: "Starts and Ends With" }
    ]
  },
  {
    title: "Metadata", syntaxRules: [
      { query: "score:>50", caption: "More Than" },
      { query: "id:<9999", caption: "Less Than" },
      { query: "width:1920", caption: "Equals" },
      { query: "height:>width", caption: "Portrait" },
      { query: "duration:<30", caption: "Under 30 Seconds" },
      { query: "id:12345", caption: "One Post" }
    ]
  }
];

const EXAMPLES: readonly SyntaxRule[] = [
  { query: "( video ~ animated ) -ai* score:>100", caption: "Moving, not AI-generated, score over 100" },
  { query: "*berry -( frozen ~ dried ) width:>height", caption: "Any berry, neither frozen nor dried, landscape" },
  { query: "( apple ~ ( green -( ripe ~ rotten ) ) )", caption: "Apple, or green but neither ripe nor rotten" },
  { query: "height:>width video duration:<30", caption: "Portrait video under 30 seconds" }
];

export interface SearchSyntaxGuideProps {
  getTextSpans: (query: string) => readonly SearchBoxTextSpan[];
}

export function SearchSyntaxGuide({ getTextSpans }: SearchSyntaxGuideProps): HTMLElement {
  const renderQuery = (query: string): HTMLElement => (
    <div className={SearchSyntaxGuideClass.query}>
      <SearchBoxMirror text={computed(() => query)} textSpans={computed(() => getTextSpans(query))} />
    </div>
  );
  return (
    <div className={SearchSyntaxGuideClass.root}>
      {SYNTAX_SECTIONS.map(({ title, syntaxRules }) => (
        <CardSection title={title}>
          {syntaxRules.map(({ query, caption }) => (
            <div className={SearchSyntaxGuideClass.rule}>
              {renderQuery(query)}
              <span className={SearchSyntaxGuideClass.caption}>{caption}</span>
            </div>
          ))}
        </CardSection>
      ))}
      <CardSection title="Examples">
        {EXAMPLES.map(({ query, caption }) => (
          <div className={SearchSyntaxGuideClass.example}>
            {renderQuery(query)}
            <span className={SearchSyntaxGuideClass.caption}>{caption}</span>
          </div>
        ))}
      </CardSection>
    </div>
  );
}
