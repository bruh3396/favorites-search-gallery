export interface RemoteApiAccess {
  verify: (apiCredentials: string) => Promise<"accepted" | "rejected" | "unrecognized" | "missingKey">;
}
