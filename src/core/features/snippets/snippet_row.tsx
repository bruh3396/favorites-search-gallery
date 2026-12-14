import { Readable, computed } from "@/core/utils/reactive/signal";
import { Checkbox } from "@/core/ui/components/desktop/checkbox/checkbox";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { ListRow } from "@/core/ui/components/desktop/list_row/list_row";
import { Snippet } from "@/core/domain/snippet/snippet";
import { h } from "@/core/ui/h/h";

export const SnippetRowClass = {
  root: "fsg-SnippetRow",
  select: "fsg-SnippetRow-select",
  name: "fsg-SnippetRow-name",
  edit: "fsg-SnippetRow-edit"
} as const;

export interface SnippetRowProps {
  snippet: Snippet;
  isSelecting: Readable<boolean>;
  selected: Readable<boolean>;
  open: () => void;
  edit: () => void;
  toggleSelected: () => void;
}

export function SnippetRow({ snippet, isSelecting, selected, open, edit, toggleSelected }: SnippetRowProps): HTMLElement {
  return (
    <ListRow className={SnippetRowClass.root}>
      <div className={SnippetRowClass.select} hidden={computed(() => !isSelecting.value)}>
        <Checkbox label={`Select ${snippet.name}`} value={selected} onValueChange={toggleSelected} />
      </div>
      <button
        className={SnippetRowClass.name}
        type="button"
        title={snippet.query}
        onClick={() => (isSelecting.peek() ? toggleSelected() : open())}
      >
        {snippet.name}
      </button>
      <div hidden={isSelecting}>
        <IconButton icon="pencil" label={`Edit ${snippet.name}`} className={SnippetRowClass.edit} onClick={edit} />
      </div>
    </ListRow>
  );
}
