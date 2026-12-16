import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/shared/button/button";
import { h } from "@/core/ui/h/h";

export const MobileWelcomeClass = {
  root: "fsg-MobileWelcome",
  edge: "fsg-MobileWelcome-edge",
  sweep: "fsg-MobileWelcome-sweep",
  title: "fsg-MobileWelcome-title",
  version: "fsg-MobileWelcome-version",
  features: "fsg-MobileWelcome-features",
  feature: "fsg-MobileWelcome-feature",
  icon: "fsg-MobileWelcome-icon",
  label: "fsg-MobileWelcome-label",
  actions: "fsg-MobileWelcome-actions",
  gotIt: "fsg-MobileWelcome-gotIt",
  star: "fsg-MobileWelcome-star"
} as const;

export interface MobileWelcomeProps {
  open: Readable<boolean>;
  version: string;
  mainFeature: MobileWelcomeProps["features"][number];
  features: readonly { readonly icon: Icon; readonly label: string }[];
  openDemos: () => void;
  openRepository: () => void;
  close: () => void;
}

const TITLE = "Favorites Search Gallery";

export function MobileWelcome({ open, version, mainFeature, features, openDemos, openRepository, close }: MobileWelcomeProps): HTMLElement {
  const renderFeature = (icon: Icon, label: string, options: { main?: boolean } = {}): HTMLElement => (
    <li className={MobileWelcomeClass.feature} data-main={options.main === true ? "" : null}>
      {createIcon(icon, MobileWelcomeClass.icon)}
      <span className={MobileWelcomeClass.label}>{label}</span>
    </li>
  );
  return (
    <div className={MobileWelcomeClass.root} data-open={computed(() => (open.value ? "" : null))}>
      <h2 className={MobileWelcomeClass.title}>
        {TITLE}
        <span className={MobileWelcomeClass.version}>{version}</span>
      </h2>
      <ul className={MobileWelcomeClass.features}>
        {renderFeature(mainFeature.icon, mainFeature.label, { main: true })}
        {features.map(({ icon, label }) => renderFeature(icon, label))}
      </ul>
      <div className={MobileWelcomeClass.actions}>
        <Button className={MobileWelcomeClass.gotIt} label="Got It" emphasis="filled" size="large" onClick={close} />
        <Button className={MobileWelcomeClass.star} label="Star" icon="star" size="large" onClick={openRepository} />
        <Button label="Demos" size="large" onClick={openDemos} />
      </div>
      <div className={MobileWelcomeClass.edge} aria-hidden="true">
        <div className={MobileWelcomeClass.sweep} />
      </div>
    </div>
  );
}
