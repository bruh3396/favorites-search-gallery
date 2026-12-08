export interface MosaicItem<Tone extends string> {
  readonly tone: Tone;
  readonly band: number | null;
}

export function groupMosaicItems<Tone extends string>(
  mosaicItems: readonly MosaicItem<Tone>[],
  itemsPerCell: number,
  tones: readonly Tone[]
): MosaicItem<Tone>[] {
  if (itemsPerCell <= 1) {
    return [...mosaicItems];
  }
  const groupedMosaicItems: MosaicItem<Tone>[] = [];

  for (let start = 0; start < mosaicItems.length; start += itemsPerCell) {
    const slicedMosaicItems = mosaicItems.slice(start, start + itemsPerCell);
    const tone = tones.find(prioritizedTone => slicedMosaicItems.some(mosaicItem => mosaicItem.tone === prioritizedTone)) ?? slicedMosaicItems[0].tone;

    groupedMosaicItems.push({ tone, band: slicedMosaicItems[0].band });
  }
  return groupedMosaicItems;
}
