import { Readable, computed } from "@/core/utils/reactive/signal";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { Button } from "@/core/ui/components/shared/button/button";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { ProgressArc } from "@/core/ui/components/desktop/progress_arc/progress_arc";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const PostListApiViewClass = {
  root: "fsg-PostListApiView",
  header: "fsg-PostListApiView-header",
  connected: "fsg-PostListApiView-connected",
  connectedMark: "fsg-PostListApiView-connectedMark",
  connectedTitle: "fsg-PostListApiView-connectedTitle",
  form: "fsg-PostListApiView-form",
  field: "fsg-PostListApiView-field",
  steps: "fsg-PostListApiView-steps",
  status: "fsg-PostListApiView-status"
} as const;

type Status = ApiConnection["status"]["value"];

const FAILURE_MESSAGES: Readonly<Record<Extract<Status, { kind: "failed" }>["reason"], string>> = {
  unreachable: "Couldn't reach Rule34. Try again.",
  loggedOut: "Log in to Rule34 first.",
  unrecognized: "No API key found. Copy the whole API Access Credentials box.",
  missingKey: "No key yet. Tick Generate New Key, then copy again.",
  rejected: "Key rejected."
};

export interface PostListApiViewProps {
  status: Readable<Status>;
  accountOptionsUrl: string;
  connect: (pastedText: string) => void;
  connectAutomatically: () => void;
  disconnect: () => void;
  close: () => void;
}

export function PostListApiView({ status, accountOptionsUrl, connect, connectAutomatically, disconnect, close }: PostListApiViewProps): HTMLElement {
  const kind = computed(() => status.value.kind);
  const message = computed(() => {
    const currentStatus = status.value;

    switch (currentStatus.kind) {
      case "busy":
        return "Connecting…";
      case "failed":
        return FAILURE_MESSAGES[currentStatus.reason];
      default:
        return "";
    }
  });
  const field = (
    <input
      className={PostListApiViewClass.field}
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
  );
  return (
    <div className={PostListApiViewClass.root}>
      <div className={PostListApiViewClass.header}>
        <IconButton icon="chevronLeft" label="Settings" onClick={close} />
        API
      </div>
      <div className={PostListApiViewClass.connected} hidden={computed(() => kind.value !== "on")}>
        <span className={PostListApiViewClass.connectedMark}>{createIcon("check", "")}</span>
        <span className={PostListApiViewClass.connectedTitle}>Connected</span>
        <Button label="Disconnect" onClick={disconnect} />
      </div>
      <div className={PostListApiViewClass.form} hidden={computed(() => kind.value === "on")}>
        {field}
        <ol className={PostListApiViewClass.steps} hidden={computed(() => kind.value !== "off")}>
          <li><span>Find API Access Credentials on <a href={accountOptionsUrl} target="_blank" rel="noopener">Account Options</a></span></li>
          <li><span>Generate and save a key, then paste it here</span></li>
        </ol>
        <div className={PostListApiViewClass.status} role="status" data-tone={kind}>
          {h("span", { hidden: computed(() => kind.value !== "busy") }, h(ProgressArc, { label: "Connecting" }))}
          {message}
        </div>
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
