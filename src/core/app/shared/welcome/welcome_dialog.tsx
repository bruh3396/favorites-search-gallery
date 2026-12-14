import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { Readable, effect } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/shared/button/button";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { h } from "@/core/ui/h/h";

export const WelcomeDialogClass = {
  root: "fsg-WelcomeDialog",
  edge: "fsg-WelcomeDialog-edge",
  sweep: "fsg-WelcomeDialog-sweep",
  panel: "fsg-WelcomeDialog-panel",
  close: "fsg-WelcomeDialog-close",
  title: "fsg-WelcomeDialog-title",
  version: "fsg-WelcomeDialog-version",
  features: "fsg-WelcomeDialog-features",
  feature: "fsg-WelcomeDialog-feature",
  icon: "fsg-WelcomeDialog-icon",
  label: "fsg-WelcomeDialog-label",
  actions: "fsg-WelcomeDialog-actions",
  action: "fsg-WelcomeDialog-action",
  star: "fsg-WelcomeDialog-star"
} as const;

export interface WelcomeDialogProps {
  isOpen: Readable<boolean>;
  version: string;
  mainFeature: WelcomeDialogProps["features"][number];
  features: readonly { readonly icon: Icon; readonly label: string }[];
  openDemos: () => void;
  openRepository: () => void;
  onClose: () => void;
}

const TITLE = "Favorites Search Gallery";

export function WelcomeDialog(props: WelcomeDialogProps): HTMLDialogElement {
  const { isOpen } = props;
  const renderFeature = (icon: Icon, label: string, options: { main?: boolean } = {}): HTMLElement => (
    <li className={WelcomeDialogClass.feature} data-main={options.main === true ? "" : null}>
      {createIcon(icon, WelcomeDialogClass.icon)}
      <span className={WelcomeDialogClass.label}>{label}</span>
    </li>
  );
  const dialog = (
    <dialog className={WelcomeDialogClass.root} aria-label={`${TITLE} ${props.version}`} onClose={props.onClose}>
      <div className={WelcomeDialogClass.panel}>
        <h2 className={WelcomeDialogClass.title}>
          {TITLE}
          <span className={WelcomeDialogClass.version}>{props.version}</span>
        </h2>
        <ul className={WelcomeDialogClass.features}>
          {renderFeature(props.mainFeature.icon, props.mainFeature.label, { main: true })}
          {props.features.map(({ icon, label }) => renderFeature(icon, label))}
        </ul>
        <div className={WelcomeDialogClass.actions}>
          <Button
            className={`${WelcomeDialogClass.action} ${WelcomeDialogClass.star}`}
            label="Star"
            icon="star"
            size="large"
            onClick={props.openRepository}
          />
          <Button className={WelcomeDialogClass.action} label="Demos" size="large" onClick={props.openDemos} />
          <Button className={WelcomeDialogClass.action} label="Got It" emphasis="filled" size="large" onClick={() => dialog.close()} />
        </div>
        <IconButton className={WelcomeDialogClass.close} icon="close" label="Close" onClick={() => dialog.close()} />
      </div>
      <div className={WelcomeDialogClass.edge} aria-hidden="true">
        <div className={WelcomeDialogClass.sweep} />
      </div>
    </dialog>
  ) as HTMLDialogElement;

  effect(() => {
    if (!isOpen.value) {
      dialog.close();
      return;
    }

    if (dialog.isConnected && !dialog.open) {
      dialog.showModal();
    }
  });
  return dialog;
}
