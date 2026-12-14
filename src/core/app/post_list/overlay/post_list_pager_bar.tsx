import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";

export const PostListPagerBarClass = {
  root: "fsg-PostListPagerBar",
  circle: "fsg-PostListPagerBar-circle",
  island: "fsg-PostListPagerBar-island",
  stepButton: "fsg-PostListPagerBar-stepButton",
  topButton: "fsg-PostListPagerBar-topButton"
} as const;

export interface PostListPagerBarProps {
  shownIndex: Readable<number>;
  infiniteScrollEnabled: Readable<boolean>;
  folded: Readable<boolean>;
  onFoldedChange: (folded: boolean) => void;
  stripChild: Child;
  canGoToNext: Readable<boolean>;
  canGoToPrevious: Readable<boolean>;
  nextPending: Readable<boolean>;
  previousPending: Readable<boolean>;
  goToNext: () => void;
  goToPrevious: () => void;
  scrollToTop: () => void;
}

interface StepButtonProps {
  icon: Icon;
  label: string;
  disabled: Readable<boolean>;
  pending: Readable<boolean>;
  onClick: () => void;
}

export function PostListPagerBar({
  shownIndex, infiniteScrollEnabled, folded, onFoldedChange, stripChild, canGoToNext, canGoToPrevious, nextPending, previousPending,
  goToNext, goToPrevious, scrollToTop
}: PostListPagerBarProps): HTMLElement {
  const pageNumber = computed(() => shownIndex.value + 1);
  const pageLabel = computed(() => `Page ${pageNumber.value}`);
  const long = computed(() => (pageNumber.value >= 100 ? "" : null));
  const pageNumberText = computed(() => String(pageNumber.value));
  return (
    <div className={PostListPagerBarClass.root}>
      <SwitchedView<boolean>
        value={infiniteScrollEnabled}
        render={currentInfiniteScrollEnabled => (currentInfiniteScrollEnabled ? (
            <span className={PostListPagerBarClass.circle} role="status" aria-label={pageLabel} title={pageLabel} data-long={long}>
              {pageNumberText}
            </span>
          ) : (
            <button
              className={PostListPagerBarClass.circle}
              type="button"
              aria-label={pageLabel}
              aria-expanded={computed(() => String(!folded.value))}
              title={computed(() => `${pageLabel.value}: click to ${folded.value ? "show" : "hide"} the pages`)}
              data-long={long}
              onClick={() => onFoldedChange(!folded.peek())}
            >
              {pageNumberText}
            </button>
          ))}
      />
      <ToggledView
        when={infiniteScrollEnabled}
        render={() => <IconButton className={PostListPagerBarClass.topButton} icon="arrowUp" label="Scroll to Top" onClick={scrollToTop} />}
      />
      <div className={PostListPagerBarClass.island} hidden={computed(() => infiniteScrollEnabled.value || folded.value)}>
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
