import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { BackButton } from "@/core/ui/components/mobile/back_button/back_button";

export const PageClass = {
  root: "fsg-Page",
  back: "fsg-Page-back",
  scroller: "fsg-Page-scroller",
  title: "fsg-Page-title"
} as const;

const FADE_DISTANCE = 40;

export interface PageProps {
  title: string;
  open: Readable<boolean>;
  close: () => void;
  children?: Child;
}

export function Page({ title, open, close, children }: PageProps): HTMLElement {
  const closed = computed(() => !open.value);
  const scroller: HTMLElement = (
    <div className={PageClass.scroller} inert={closed}>
      <h2 className={PageClass.title}>{title}</h2>
      {children}
    </div>
  );
  const fade = (): void => {
    scroller.style.setProperty("--fsg-Page-fade", String(Math.min(1, scroller.scrollTop / FADE_DISTANCE)));
  };

  scroller.addEventListener("scroll", fade, { passive: true });
  effect(() => {
    if (open.value) {
      scroller.scrollTop = 0;
      fade();
    }
  });
  return (
    <section
      className={PageClass.root}
      aria-label={title}
      aria-hidden={computed(() => (open.value ? null : "true"))}
      data-open={computed(() => (open.value ? "" : null))}
    >
      <div className={PageClass.back} inert={closed}>
        <BackButton close={close} />
      </div>
      {scroller}
    </section>
  );
}
