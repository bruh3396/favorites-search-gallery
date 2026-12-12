export interface ScrollHeading {
  readonly isScrollingDown: boolean;
  readonly turnPosition: number;
}

export interface ScrollHeadingConfiguration {
  readonly turnDistance: number;
}

export function updateScrollHeading(scrollHeading: ScrollHeading, viewportTop: number, { turnDistance }: ScrollHeadingConfiguration): ScrollHeading {
  const { isScrollingDown, turnPosition } = scrollHeading;
  const isPastTurnPosition = isScrollingDown ? viewportTop > turnPosition : viewportTop < turnPosition;

  if (isPastTurnPosition) {
    return { isScrollingDown, turnPosition: viewportTop };
  }
  return Math.abs(viewportTop - turnPosition) >= turnDistance ? { isScrollingDown: !isScrollingDown, turnPosition: viewportTop } : scrollHeading;
}
