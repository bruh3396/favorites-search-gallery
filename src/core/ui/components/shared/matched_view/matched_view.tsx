import { Readable, computed } from "@/core/utils/reactive/signal";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { h } from "@/core/ui/h/h";

type Tagged<K extends PropertyKey> = Readonly<Record<K, string>>;
type Matched<T, K extends keyof T, P> = Extract<T, Readonly<Record<K, P>>>;

export interface MatchedViewProps<T extends Tagged<K>, K extends keyof T & string> {
  value: Readable<T>;
  tag: K;
  renderByTag: { [P in T[K]]: (matchedValue: Readable<Matched<T, K, P>>) => HTMLElement };
}

export function MatchedView<T extends Tagged<K>, K extends keyof T & string>({ value, tag, renderByTag }: MatchedViewProps<T, K>): HTMLElement {
  const shownTag = computed(() => value.value[tag]);
  return <SwitchedView<T[K]> value={shownTag} render={currentTag => renderByTag[currentTag](followMatches(value, tag, currentTag))} />;
}

function followMatches<T extends Tagged<K>, K extends keyof T & string, P extends T[K]>(
  value: Readable<T>,
  tag: K,
  matchedTag: P
): Readable<Matched<T, K, P>> {
  let lastMatchedValue = value.peek() as Matched<T, K, P>;
  return computed(() => {
    const currentValue = value.value;

    if (currentValue[tag] === matchedTag) {
      lastMatchedValue = currentValue as Matched<T, K, P>;
    }
    return lastMatchedValue;
  });
}
