import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { Button } from "@/core/ui/components/shared/button/button";
import { computed } from "@/core/utils/reactive/signal";
import { describeApiConnectionStatus } from "@/core/features/api_connection/api_connection_status_describer";
import { h } from "@/core/ui/h/h";

export const MobilePostListApiViewClass = {
  root: "fsg-MobilePostListApiView",
  connected: "fsg-MobilePostListApiView-connected",
  form: "fsg-MobilePostListApiView-form",
  field: "fsg-MobilePostListApiView-field",
  steps: "fsg-MobilePostListApiView-steps",
  status: "fsg-MobilePostListApiView-status"
} as const;

export interface MobilePostListApiViewProps {
  status: ApiConnection["status"];
  accountOptionsUrl: string;
  connect: (pastedText: string) => void;
  connectAutomatically: () => void;
  disconnect: () => void;
}

export function MobilePostListApiView({ status, accountOptionsUrl, connect, connectAutomatically, disconnect }: MobilePostListApiViewProps): HTMLElement {
  const kind = computed(() => status.value.kind);
  const message = computed(() => describeApiConnectionStatus(status.value));
  return (
    <div className={MobilePostListApiViewClass.root}>
      <div className={MobilePostListApiViewClass.connected} hidden={computed(() => kind.value !== "on")}>
        <span>Connected</span>
        <Button label="Disconnect" onClick={disconnect} />
      </div>
      <div className={MobilePostListApiViewClass.form} hidden={computed(() => kind.value === "on")}>
        <ol className={MobilePostListApiViewClass.steps} hidden={computed(() => kind.value !== "off")}>
          <li>Find API Access Credentials on <a href={accountOptionsUrl} target="_blank" rel="noopener">Account Options</a></li>
          <li>Generate and save a key, then paste it here</li>
        </ol>
        <input
          className={MobilePostListApiViewClass.field}
          type="text"
          spellcheck={false}
          autocomplete="off"
          placeholder="Paste credentials"
          aria-label="API Credentials"
          disabled={computed(() => kind.value === "busy")}
          aria-invalid={computed(() => String(kind.value === "failed"))}
          onPaste={(event: ClipboardEvent) => {
            event.preventDefault();
            connect(event.clipboardData?.getData("text") ?? "");
          }}
          onKeydown={(event: KeyboardEvent) => {
            if (event.key === "Enter" && !event.isComposing) {
              event.preventDefault();
              connect((event.currentTarget as HTMLInputElement).value);
            }
          }}
        />
        <div className={MobilePostListApiViewClass.status} role="status" data-tone={kind} hidden={computed(() => message.value === "")}>{message}</div>
        <Button
          icon="bolt"
          label="Connect Automatically"
          emphasis="filled"
          size="large"
          disabled={computed(() => kind.value === "busy")}
          onClick={connectAutomatically}
        />
      </div>
    </div>
  );
}
