import { ApiConnection } from "@/core/features/api_connection/api_connection";

type ApiConnectionStatus = ApiConnection["status"]["value"];

const FAILURE_MESSAGES: Readonly<Record<Extract<ApiConnectionStatus, { kind: "failed" }>["reason"], string>> = {
  unreachable: "Couldn't reach Rule34. Try again.",
  loggedOut: "Log in to Rule34 first.",
  unrecognized: "No API key found. Copy the whole API Access Credentials box.",
  missingKey: "No key yet. Tick Generate New Key, then copy again.",
  rejected: "Key rejected."
};

export function describeApiConnectionStatus(apiConnectionStatus: ApiConnectionStatus): string {
  switch (apiConnectionStatus.kind) {
    case "busy":
      return "Connecting…";
    case "failed":
      return FAILURE_MESSAGES[apiConnectionStatus.reason];
    default:
      return "";
  }
}
