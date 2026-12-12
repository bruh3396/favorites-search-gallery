import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";

const USER_ID = /^[0-9]+$/;

export function parseRule34ApiCredentials(line: string): Rule34ApiCredentials | undefined {
  const params = new URLSearchParams(line.trim());
  const apiKey = params.get("api_key");
  const userId = params.get("user_id") ?? "";

  if (apiKey === null || !USER_ID.test(userId)) {
    return undefined;
  }
  return { apiKey, userId };
}
