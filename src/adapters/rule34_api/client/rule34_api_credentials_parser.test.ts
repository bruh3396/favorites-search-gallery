import { describe, expect, test } from "vitest";
import { parseRule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials_parser";

const CREDENTIALS = { apiKey: "a985480bec", userId: "2236924" };

describe("parseRule34ApiCredentials", () => {
  test("reads the line copied from account options", () => {
    expect(parseRule34ApiCredentials("&api_key=a985480bec&user_id=2236924")).toEqual(CREDENTIALS);
  });

  test("ignores whitespace around the line", () => {
    expect(parseRule34ApiCredentials("  &api_key=a985480bec&user_id=2236924\n")).toEqual(CREDENTIALS);
  });

  test("reads the parts in either order", () => {
    expect(parseRule34ApiCredentials("&user_id=2236924&api_key=a985480bec")).toEqual(CREDENTIALS);
  });

  test("reads the parts out of a full API url", () => {
    expect(parseRule34ApiCredentials("https://api.rule34.xxx/index.php?page=dapi&s=post&q=index&api_key=a985480bec&user_id=2236924")).toEqual(CREDENTIALS);
  });

  test("reads an empty key from an account that has not generated one", () => {
    expect(parseRule34ApiCredentials("&api_key=&user_id=2236924")).toEqual({ apiKey: "", userId: "2236924" });
  });

  test("reads nothing without a key", () => {
    expect(parseRule34ApiCredentials("&user_id=2236924")).toBeUndefined();
  });

  test("reads nothing without a user", () => {
    expect(parseRule34ApiCredentials("&api_key=a985480bec")).toBeUndefined();
  });

  test("reads nothing from a user id that is not a number", () => {
    expect(parseRule34ApiCredentials("&api_key=a985480bec&user_id=abc")).toBeUndefined();
  });

  test("reads nothing from other text", () => {
    expect(parseRule34ApiCredentials("hello")).toBeUndefined();
  });
});
