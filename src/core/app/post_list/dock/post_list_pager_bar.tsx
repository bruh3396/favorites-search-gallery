import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { Icon } from "@/core/ui/components/icon/icon";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";

export const PostListPagerBarClass = {
  root: "fsg-PostListPagerBar",
  circle: "fsg-PostListPagerBar-circle",
  island: "fsg-PostListPagerBar-island",
  stepButton: "fsg-PostListPagerBar-stepButton"
} as const;

export interface PostListPagerBarProps {
  shownIndex: Readable<number>;
  folded: Readable<boolean>;
  onFoldedChange: (folded: boolean) => void;
  stripChild: Child;
  canGoToNext: Readable<boolean>;
  canGoToPrevious: Readable<boolean>;
  nextPending: Readable<boolean>;
  previousPending: Readable<boolean>;
  goToNext: () => void;
  goToPrevious: () => void;
}

interface StepButtonProps {
  icon: Icon;
  label: string;
  disabled: Readable<boolean>;
  pending: Readable<boolean>;
  onClick: () => void;
}

export function PostListPagerBar({
  shownIndex, folded, onFoldedChange, stripChild, canGoToNext, canGoToPrevious, nextPending, previousPending, goToNext, goToPrevious
}: PostListPagerBarProps): HTMLElement {
  const pageNumber = computed(() => shownIndex.value + 1);
  return (
    <div className={PostListPagerBarClass.root}>
      <button
        className={PostListPagerBarClass.circle}
        type="button"
        aria-label={computed(() => `Page ${pageNumber.value}`)}
        aria-expanded={computed(() => String(!folded.value))}
        title={computed(() => `Page ${pageNumber.value}: click to ${folded.value ? "show" : "hide"} the pages`)}
        data-long={computed(() => (pageNumber.value >= 100 ? "" : null))}
        onClick={() => onFoldedChange(!folded.peek())}
      >
        {computed(() => String(pageNumber.value))}
      </button>
      <div className={PostListPagerBarClass.island} hidden={folded}>
        <StepButton icon="chevronLeft" label="Previous Page"
          disabled={computed(() => !canGoToPrevious.value)} pending={previousPending} onClick={goToPrevious}
        />
        {stripChild}
        <StepButton icon="chevronRight" label="Next Page" disabled={computed(() => !canGoToNext.value)} pending={nextPending} onClick={goToNext} />
      </div>
    </div>
  );
}

function StepButton({ icon, label, disabled, pending, onClick }: StepButtonProps): HTMLElement {
  const button = (
    <IconButton
      className={PostListPagerBarClass.stepButton}
      icon={icon}
      label={label}
      disabled={disabled}
      onClick={onClick}
    />
  );

  effect(() => button.toggleAttribute("data-pending", pending.value));
  return button;
}
