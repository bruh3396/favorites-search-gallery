import { Child, h } from "@/core/ui/h/h";
import { AccessoryKey } from "@/core/ui/components/mobile/accessory_key/accessory_key";
import { insertSearchSyntaxKey } from "@/core/app/shared/search_editor/search_syntax_key_inserter";

export const SearchSyntaxKeysClass = {
  root: "fsg-SearchSyntaxKeys"
} as const;

type SearchSyntaxKeyGlyph = Parameters<typeof insertSearchSyntaxKey>[2];

const SYNTAX_KEYS: readonly { readonly searchSyntaxKey: SearchSyntaxKeyGlyph; readonly label: string }[] = [
  { searchSyntaxKey: "(", label: "Group" },
  { searchSyntaxKey: ")", label: "End Group" },
  { searchSyntaxKey: "~", label: "Or" },
  { searchSyntaxKey: "-", label: "Negate" },
  { searchSyntaxKey: "*", label: "Wildcard" },
  { searchSyntaxKey: ":", label: "Metadata" }
];

export interface SearchSyntaxKeysProps {
  insert: (searchSyntaxKey: SearchSyntaxKeyGlyph) => void;
  endChild?: Child;
}

export function SearchSyntaxKeys({ insert, endChild }: SearchSyntaxKeysProps): HTMLElement {
  return (
    <div className={SearchSyntaxKeysClass.root} onPointerdown={event => event.preventDefault()}>
      {SYNTAX_KEYS.map(({ searchSyntaxKey, label }) => (
        <AccessoryKey glyph={searchSyntaxKey} label={label} onClick={() => insert(searchSyntaxKey)} />
      ))}
      {endChild}
    </div>
  );
}
