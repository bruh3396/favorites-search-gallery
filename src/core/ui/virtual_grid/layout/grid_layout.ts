export interface GridLayout {
  readonly lefts: Float64Array;
  readonly tops: Float64Array;
  readonly widths: Float64Array;
  readonly heights: Float64Array;
  readonly height: number;
  readonly tallestCellHeight: number;
  readonly rowGap: number;
}
