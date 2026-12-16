import { CardRow } from "@/core/ui/components/mobile/card_row/card_row";
import { CardSection } from "@/core/ui/components/mobile/card_section/card_section";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesHelpProps {
  openWelcome: () => void;
  openSearchSyntax: () => void;
}

export function MobileFavoritesHelp({ openWelcome, openSearchSyntax }: MobileFavoritesHelpProps): HTMLElement {
  return (
    <div>
      <CardSection title="Reference">
        <CardRow label="Welcome" icon="info" onClick={openWelcome} />
        <CardRow label={HELP_LINKS.searchSyntax.label} icon="search" chevron onClick={openSearchSyntax} />
      </CardSection>
      <CardSection title="Development">
        <CardRow label={HELP_LINKS.reportBug.label} icon="github" href={HELP_LINKS.reportBug.url} />
        <CardRow label={HELP_LINKS.changelog.label} icon="fileText" href={HELP_LINKS.changelog.url} />
      </CardSection>
      <CardSection title="Support">
        <CardRow label={HELP_LINKS.star.label} icon="star" href={HELP_LINKS.star.url} />
      </CardSection>
    </div>
  );
}
