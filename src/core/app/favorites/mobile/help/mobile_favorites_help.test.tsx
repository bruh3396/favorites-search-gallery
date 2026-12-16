import { MobileFavoritesHelp, MobileFavoritesHelpProps } from "@/core/app/favorites/mobile/help/mobile_favorites_help";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { HELP_LINKS } from "@/core/app/shared/help_links";

function setup(): { help: HTMLElement; mobileFavoritesHelpProps: MobileFavoritesHelpProps; findButton: (label: string) => HTMLButtonElement } {
  const mobileFavoritesHelpProps: MobileFavoritesHelpProps = { openWelcome: vi.fn(), openSearchSyntax: vi.fn() };
  const { result: help } = render(document, () => <MobileFavoritesHelp {...mobileFavoritesHelpProps} />);
  return {
    help,
    mobileFavoritesHelpProps,
    findButton: label => [...help.querySelectorAll("button")].find(button => button.textContent === label)!
  };
}

describe("MobileFavoritesHelp", () => {
  test("opens the welcome and Search Syntax from their rows", () => {
    const { mobileFavoritesHelpProps, findButton } = setup();

    findButton("Welcome").click();
    findButton("Search Syntax").click();
    expect([vi.mocked(mobileFavoritesHelpProps.openWelcome).mock.calls.length, vi.mocked(mobileFavoritesHelpProps.openSearchSyntax).mock.calls.length])
      .toEqual([1, 1]);
  });

  test("links to bug reports, the changelog and the repository, each in a new tab", () => {
    const { help } = setup();

    expect([...help.querySelectorAll("a")].map(link => [link.textContent, link.getAttribute("href"), link.target])).toEqual([
      [HELP_LINKS.reportBug.label, HELP_LINKS.reportBug.url, "_blank"],
      [HELP_LINKS.changelog.label, HELP_LINKS.changelog.url, "_blank"],
      [HELP_LINKS.star.label, HELP_LINKS.star.url, "_blank"]
    ]);
  });

  test("groups its rows under Reference, Development and Support", () => {
    const { help } = setup();

    expect([...help.querySelectorAll("section")].map(section => section.ariaLabelledByElements?.[0].textContent))
      .toEqual(["Reference", "Development", "Support"]);
  });
});
