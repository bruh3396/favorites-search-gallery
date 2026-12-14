import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MobileFavoritesHelp } from "@/core/app/mobile_favorites/help/mobile_favorites_help";

describe("MobileFavoritesHelp", () => {
  test("opens Search Syntax from its row", () => {
    const openSearchSyntax = vi.fn();
    const { result: help } = render(document, () => <MobileFavoritesHelp openSearchSyntax={openSearchSyntax} />);

    help.querySelector("button")!.click();
    expect([help.querySelector("button")!.textContent, openSearchSyntax.mock.calls.length]).toEqual(["Search Syntax", 1]);
  });

  test("links to bug reports, the changelog and the repository, each in a new tab", () => {
    const { result: help } = render(document, () => <MobileFavoritesHelp openSearchSyntax={vi.fn()} />);

    expect([...help.querySelectorAll("a")].map(link => [link.textContent, link.getAttribute("href"), link.target])).toEqual([
      [HELP_LINKS.reportBug.label, HELP_LINKS.reportBug.url, "_blank"],
      [HELP_LINKS.changelog.label, HELP_LINKS.changelog.url, "_blank"],
      [HELP_LINKS.star.label, HELP_LINKS.star.url, "_blank"]
    ]);
  });

  test("groups its rows under Reference, Development and Support", () => {
    const { result: help } = render(document, () => <MobileFavoritesHelp openSearchSyntax={vi.fn()} />);

    expect([...help.querySelectorAll("section")].map(section => section.ariaLabelledByElements?.[0].textContent))
      .toEqual(["Reference", "Development", "Support"]);
  });
});
