import { Icon, createIcon } from "@/core/ui/components/icon/icon";
import { Readable, effect } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/button/button";
import { h } from "@/core/ui/h/h";

export const WelcomeDialogClass = {
  root: "fsg-WelcomeDialog",
  brand: "fsg-WelcomeDialog-brand",
  logo: "fsg-WelcomeDialog-logo",
  version: "fsg-WelcomeDialog-version",
  grid: "fsg-WelcomeDialog-grid",
  tile: "fsg-WelcomeDialog-tile",
  glyph: "fsg-WelcomeDialog-glyph",
  icon: "fsg-WelcomeDialog-icon",
  label: "fsg-WelcomeDialog-label",
  enable: "fsg-WelcomeDialog-enable",
  footer: "fsg-WelcomeDialog-footer"
} as const;

export interface WelcomeDialogProps {
  isOpen: Readable<boolean>;
  version: string;
  mainFeature: WelcomeDialogProps["features"][number];
  features: readonly { readonly icon: Icon; readonly label: string }[];
  postListEnabled: Readable<boolean>;
  enablePostList: () => void;
  openDemos: () => void;
  openRepository: () => void;
  onClose: () => void;
}

export function WelcomeDialog(props: WelcomeDialogProps): HTMLDialogElement {
  const { isOpen, postListEnabled } = props;
  const renderTile = (icon: Icon, label: string, options: { main?: boolean; child?: HTMLElement } = {}): HTMLElement => (
    <div className={WelcomeDialogClass.tile} data-main={options.main === true ? "" : null}>
      <div className={WelcomeDialogClass.glyph}>{createIcon(icon, WelcomeDialogClass.icon)}</div>
      <span className={WelcomeDialogClass.label}>{label}</span>
      {options.child ?? null}
    </div>
  );
  const dialog = (
    <dialog className={WelcomeDialogClass.root} aria-label={`Favorites Search Gallery ${props.version}`} onClose={props.onClose}>
      <div className={WelcomeDialogClass.grid}>
        {renderTile(props.mainFeature.icon, props.mainFeature.label, { main: true })}
        {props.features.map(({ icon, label }) => renderTile(icon, label))}
        {renderTile("layoutFlow", "Posts Page", {
          child: (
            <Button
              className={WelcomeDialogClass.enable}
              label="Turn On"
              pressed={postListEnabled}
              disabled={postListEnabled}
              onClick={props.enablePostList}
            />
          )
        })}
        <button type="button" className={WelcomeDialogClass.tile} data-star="" onClick={props.openRepository}>
          <div className={WelcomeDialogClass.glyph}>{createIcon("star", WelcomeDialogClass.icon)}</div>
          <span className={WelcomeDialogClass.label}>Star</span>
        </button>
      </div>
      <footer className={WelcomeDialogClass.footer}>
        <Button label="Demos" onClick={props.openDemos} />
        <div className={WelcomeDialogClass.brand}>
          {createIcon("logo", WelcomeDialogClass.logo)}
          <span className={WelcomeDialogClass.version}>{props.version}</span>
        </div>
        <Button label="Got It" emphasis="filled" onClick={() => dialog.close()} />
      </footer>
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
