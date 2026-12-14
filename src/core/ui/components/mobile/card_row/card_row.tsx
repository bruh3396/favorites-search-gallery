import { Child, Reactive, h } from "@/core/ui/h/h";
import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";

export const CardRowClass = {
  root: "fsg-CardRow",
  icon: "fsg-CardRow-icon",
  trailing: "fsg-CardRow-trailing"
} as const;

export interface CardRowProps {
  label: Reactive<string>;
  icon?: Icon;
  trailingChild?: Child;
  chevron?: boolean;
  href?: string;
  onClick?: () => void;
}

export function CardRow({ label, icon, trailingChild, chevron = false, href, onClick }: CardRowProps): HTMLElement {
  const shownTrailingChild = chevron ? createIcon("chevronRight", CardRowClass.icon) : trailingChild;
  const content = [
    icon === undefined ? null : createIcon(icon, CardRowClass.icon),
    <span>{label}</span>,
    shownTrailingChild === undefined ? null : <span className={CardRowClass.trailing}>{shownTrailingChild}</span>
  ];

  if (href !== undefined) {
    return <a className={CardRowClass.root} href={href} target="_blank" rel="noopener">{content}</a>;
  }

  if (onClick !== undefined) {
    return <button type="button" className={CardRowClass.root} onClick={onClick}>{content}</button>;
  }
  return <div className={CardRowClass.root}>{content}</div>;
}
