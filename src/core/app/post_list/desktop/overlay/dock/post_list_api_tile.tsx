import { Readable, computed } from "@/core/utils/reactive/signal";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { TileButton } from "@/core/ui/components/desktop/tile_button/tile_button";
import { h } from "@/core/ui/h/h";

type Status = ApiConnection["status"]["value"];

const STATUS_LABELS: Readonly<Record<Status["kind"], string>> = {
  off: "Off", busy: "Connecting", on: "On", failed: "Off"
};

export interface PostListApiTileProps {
  status: Readable<Status>;
  openApiView: () => void;
}

export function PostListApiTile({ status, openApiView }: PostListApiTileProps): HTMLElement {
  const kind = computed(() => status.value.kind);
  return (
    <TileButton
      icon="bolt"
      label="API"
      value={computed(() => STATUS_LABELS[kind.value])}
      lit={computed(() => kind.value === "on" || kind.value === "busy")}
      onClick={openApiView}
    />
  );
}
