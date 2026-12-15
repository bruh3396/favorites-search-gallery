import { h } from "@/core/ui/h/h";
import { insertSearchSyntaxKey } from "@/core/app/favorites/mobile/screen/search_editor/search_syntax_key_inserter";

export const SearchSyntaxKeysClass = {
  root: "fsg-SearchSyntaxKeys",
  key: "fsg-SearchSyntaxKeys-key",
  guideKey: "fsg-SearchSyntaxKeys-guideKey"
} as const;

type SearchSyntaxKey = Parameters<typeof insertSearchSyntaxKey>[2];

const SYNTAX_KEYS: readonly { readonly searchSyntaxKey: SearchSyntaxKey; readonly label: string }[] = [
  { searchSyntaxKey: "(", label: "Group" },
  { searchSyntaxKey: ")", label: "End Group" },
  { searchSyntaxKey: "~", label: "Or" },
  { searchSyntaxKey: "-", label: "Negate" },
  { searchSyntaxKey: "*", label: "Wildcard" },
  { searchSyntaxKey: ":", label: "Metadata" }
];

export interface SearchSyntaxKeysProps {
  insert: (searchSyntaxKey: SearchSyntaxKey) => void;
  openSearchSyntax: () => void;
}

export function SearchSyntaxKeys({ insert, openSearchSyntax }: SearchSyntaxKeysProps): HTMLElement {
  return (
    <div className={SearchSyntaxKeysClass.root} onPointerdown={event => event.preventDefault()}>
      {SYNTAX_KEYS.map(({ searchSyntaxKey, label }) => (
        <button type="button" className={SearchSyntaxKeysClass.key} aria-label={label} onClick={() => insert(searchSyntaxKey)}>{searchSyntaxKey}</button>
      ))}
      <button
        type="button"
        className={`${SearchSyntaxKeysClass.key} ${SearchSyntaxKeysClass.guideKey}`}
        aria-label="Search Syntax"
        onClick={openSearchSyntax}
      >
        ?
      </button>
    </div>
  );
}
