import { Child, Reactive, h } from "@/core/ui/h/h";

export const CardSectionClass = {
  heading: "fsg-CardSection-heading",
  card: "fsg-CardSection-card"
} as const;

export interface CardSectionProps {
  title: Reactive<string>;
  children?: Child;
}

export function CardSection({ title, children }: CardSectionProps): HTMLElement {
  const heading = <h3 className={CardSectionClass.heading}>{title}</h3>;
  const section = (
    <section>
      {heading}
      <div className={CardSectionClass.card}>{children}</div>
    </section>
  );

  section.ariaLabelledByElements = [heading];
  return section;
}
