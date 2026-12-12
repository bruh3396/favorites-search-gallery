import { describe, expect, test } from "vitest";
import { parseRule34AccountOptions } from "@/adapters/rule34/client/rule34_account_options_parser";

function createAccountOptionsPage(apiKey: string): string {
  return `
    <form action="index.php?page=account&amp;s=options" method="post">
      <textarea id="tags" name="tags">apple banana</textarea>
      <input type="text" name="cthreshold" value="0">
      <textarea name="my_tags"></textarea>
      <select name="mobile_layout"><option value="default" selected>Default</option><option value="force-on">On</option></select>
      <input type="checkbox" id="showAutocomplete">
      <input type="text" name="patreon_email" value="">
      <input id="radThemeDark" type="radio" name="theme" checked>
      <textarea cols="50" rows="4">&amp;api_key=${apiKey}&amp;user_id=7</textarea>
      <input type="checkbox" name="generate_api_key">
      <input type="hidden" name="csrf" value="token123">
      <input type="submit" name="submit" value="Save">
    </form>
  `;
}

describe("parseRule34AccountOptions", () => {
  test("reads the API credentials", () => {
    expect(parseRule34AccountOptions(createAccountOptionsPage("abc123"))?.apiCredentials).toBe("&api_key=abc123&user_id=7");
  });

  test("reads API credentials with an empty key", () => {
    expect(parseRule34AccountOptions(createAccountOptionsPage(""))?.apiCredentials).toBe("&api_key=&user_id=7");
  });

  test("posts every setting back as it stands, with the save button and a key request", () => {
    const apiKeyGenerationForm = parseRule34AccountOptions(createAccountOptionsPage(""))?.apiKeyGenerationForm;

    expect([...apiKeyGenerationForm!]).toEqual([
      ["tags", "apple banana"],
      ["cthreshold", "0"],
      ["my_tags", ""],
      ["mobile_layout", "default"],
      ["patreon_email", ""],
      ["theme", "on"],
      ["csrf", "token123"],
      ["submit", "Save"],
      ["generate_api_key", "on"]
    ]);
  });

  test("finds nothing on a page without API credentials, as when logged out", () => {
    expect(parseRule34AccountOptions("<form><input name=\"user\"></form>")).toBeUndefined();
  });
});
