import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MobilePostListHelp } from "@/core/app/post_list/mobile/help/mobile_post_list_help";

describe("MobilePostListHelp", () => {
  test("links the bug tracker, the changelog and the repository", () => {
    const { result: help } = render(document, () => <MobilePostListHelp />);

    expect([...help.querySelectorAll("a")].map(link => link.getAttribute("href")))
      .toEqual([HELP_LINKS.reportBug.url, HELP_LINKS.changelog.url, HELP_LINKS.star.url]);
  });
});
