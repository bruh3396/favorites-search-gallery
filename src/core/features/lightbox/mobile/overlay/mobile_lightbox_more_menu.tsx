import { CardRow } from "@/core/ui/components/mobile/card_row/card_row";
import { h } from "@/core/ui/h/h";

export const MobileLightboxMoreMenuClass = {
  root: "fsg-MobileLightboxMoreMenu",
  card: "fsg-MobileLightboxMoreMenu-card"
} as const;

export interface MobileLightboxMoreMenuProps {
  download: () => void;
  openOriginal: () => void;
  openPostPage: () => void;
  startSlideshow: () => void;
}

export function MobileLightboxMoreMenu({ download, openOriginal, openPostPage, startSlideshow }: MobileLightboxMoreMenuProps): HTMLElement {
  return (
    <div className={MobileLightboxMoreMenuClass.root}>
      <div className={MobileLightboxMoreMenuClass.card}>
        <CardRow label="Download" icon="download" onClick={download} />
        <CardRow label="Original" icon="image" onClick={openOriginal} />
        <CardRow label="Post Page" icon="fileText" onClick={openPostPage} />
      </div>
      <div className={MobileLightboxMoreMenuClass.card}>
        <CardRow label="Start Slideshow" icon="play" onClick={startSlideshow} />
      </div>
    </div>
  );
}
