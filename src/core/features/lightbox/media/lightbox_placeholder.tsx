import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const LightboxPlaceholderClass = {
  root: "fsg-LightboxPlaceholder"
} as const;

export interface LightboxPlaceholderProps {
  src: Readable<string | undefined>;
}

export function LightboxPlaceholder({ src }: LightboxPlaceholderProps): HTMLImageElement {
  return (
    <img
      className={LightboxPlaceholderClass.root}
      alt=""
      hidden={computed(() => src.value === undefined)}
      src={computed(() => src.value ?? "")}
    />
  ) as HTMLImageElement;
}
