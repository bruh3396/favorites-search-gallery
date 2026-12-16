import { Child, h } from "@/core/ui/h/h";
import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";

export const MobilePostListDrawerClass = {
  root: "fsg-MobilePostListDrawer",
  brand: "fsg-MobilePostListDrawer-brand",
  logo: "fsg-MobilePostListDrawer-logo",
  version: "fsg-MobilePostListDrawer-version",
  card: "fsg-MobilePostListDrawer-card",
  link: "fsg-MobilePostListDrawer-link",
  linkIcon: "fsg-MobilePostListDrawer-linkIcon"
} as const;

export interface MobilePostListDrawerProps {
  version: string;
  siteLinks: readonly { readonly label: string; readonly icon: Icon; readonly href: string }[];
  pages: readonly { readonly label: string; readonly icon: Icon; open: () => void }[];
}

export function MobilePostListDrawer({ version, siteLinks, pages }: MobilePostListDrawerProps): HTMLElement {
  return (
    <nav className={MobilePostListDrawerClass.root}>
      <div className={MobilePostListDrawerClass.brand}>
        {createIcon("logo", MobilePostListDrawerClass.logo)}
        Favorites Search Gallery
        <span className={MobilePostListDrawerClass.version}>{version}</span>
      </div>
      <div className={MobilePostListDrawerClass.card}>
        {siteLinks.map(({ label, icon, href }) => (
          <a className={MobilePostListDrawerClass.link} href={href} target="_blank" rel="noopener">{renderLinkContent(label, icon)}</a>
        ))}
      </div>
      <div className={MobilePostListDrawerClass.card}>
        {pages.map(({ label, icon, open }) => (
          <button type="button" className={MobilePostListDrawerClass.link} onClick={open}>{renderLinkContent(label, icon)}</button>
        ))}
      </div>
    </nav>
  );
}

function renderLinkContent(label: string, icon: Icon): Child {
  return [createIcon(icon, MobilePostListDrawerClass.linkIcon), label];
}
