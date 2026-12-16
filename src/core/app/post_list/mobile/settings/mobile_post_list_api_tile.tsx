import { Readable, computed } from "@/core/utils/reactive/signal";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { MobileTileButton } from "@/core/ui/components/mobile/mobile_tile_button/mobile_tile_button";
import { h } from "@/core/ui/h/h";

type Status = ApiConnection["status"]["value"];

const STATUS_LABELS: Readonly<Record<Status["kind"], string>> = {
  off: "Off", busy: "Connecting", on: "On", failed: "Off"
};

export interface MobilePostListApiTileProps {
  status: Readable<Status>;
  openApiView: () => void;
}

export function MobilePostListApiTile({ status, openApiView }: MobilePostListApiTileProps): HTMLElement {
  const kind = computed(() => status.value.kind);
  return (
    <MobileTileButton
      icon="bolt"
      label="API"
      value={computed(() => STATUS_LABELS[kind.value])}
      lit={computed(() => kind.value === "on" || kind.value === "busy")}
      onClick={openApiView}
    />
  );
}
