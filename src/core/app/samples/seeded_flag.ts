import { Sample } from "@/core/app/samples/sample";
import { StoredValue } from "@/core/utils/storage/stored_value";

export function createSeededFlag(seededSamples: StoredValue<readonly Sample[]>, sample: Sample): Pick<StoredValue<boolean>, "value" | "set"> {
  return {
    get value(): boolean {
      return seededSamples.value.includes(sample);
    },
    set: (seeded): void => {
      const unseededSamples = seededSamples.value.filter(seededSample => seededSample !== sample);

      seededSamples.set(seeded ? [...unseededSamples, sample] : unseededSamples);
    }
  };
}
