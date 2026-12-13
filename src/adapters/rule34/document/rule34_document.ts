import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { Rule34PageName } from "@/adapters/rule34/document/rule34_page_name";
import { ThemeColors } from "@/core/boundary/theme/theme_colors";
import { ThemeDefinition } from "@/core/boundary/theme/theme_definition";

const TAG_BLACKLIST_ENCODINGS = 3;
const COOKIE_LIFETIME_SECONDS = 365 * 24 * 60 * 60;
const HEADER_SELECTOR = "#header";
const HEADER_BACKGROUND_SELECTOR = "#header, #site-title, #navbar";
const HEADER_TEXT_SELECTOR = "#header *";
const CURRENT_NAV_TAB_SELECTOR = "#navbar li.current-page, #subnavbar";
const HIGHLIGHT_ACCENT_SHARE = "30%";
const NATIVE_STYLESHEET_SELECTOR = "link[rel=\"stylesheet\"][title=\"default\"]";
const NATIVE_STYLESHEET_NAME = /(desktop|mobile)(?:-dark)?\.css/;
const PAGINATOR_SELECTOR = "#paginator";
const NATIVE_CONTENT_SELECTOR = "#content, div:has(.thumb)";
const POST_LIST_SELECTOR = "#post-list";
const POST_LIST_NATIVE_CHILDREN_SELECTOR = ":scope > :not(.sidebar)";
const POST_LIST_SIDEBAR_SELECTOR = "#post-list > .sidebar";
const SIDEBAR_SWITCHES_SELECTOR = "#displayOptions";
const SIDEBAR_SWITCHES_CSS = [
  `${SIDEBAR_SWITCHES_SELECTOR} label { display: flex; justify-content: space-between; align-items: center; gap: 0.5em; white-space: normal; }`,
  `${SIDEBAR_SWITCHES_SELECTOR} .switch { flex-shrink: 0; }`
].join("\n");
const POST_LIST_CONTENT_CLASS = "content";
const REMOVE_BUTTON_SELECTOR = "a[onclick*=\"page=favorites&s=delete\"]";
const MY_FAVORITES_SELECTOR = "#my-favorites";
const USER_ID_COOKIE = /^([0-9]+)(?:\.|$)/;
const UNUSED_SCRIPT = /(?:fluidplayer|awesomplete)/;
const UNUSED_GLOBALS = [
  "fluidPlayer", "webpackChunkfluid_player", "Awesomplete", "dashjs",
  "Post",
  "getCaptcha", "loadCaptchaScript",
  "captchaInstance", "captchaInstanceFormKey", "captchaSiteKey",
  "captchaProvider", "captchaScriptLoaded", "captchaRenderIdFn",
  "captchaResponseFormKey", "captchaCSSClass"
];

export interface Rule34DocumentDependencies {
  pageWindow: Window;
}

export class Rule34Document {
  private readonly postListPaginators = new Map<number, HTMLElement>();
  private themeDefinition: ThemeDefinition | null = null;
  private pageThemeStyle: HTMLStyleElement | null = null;

  constructor(private readonly dependencies: Rule34DocumentDependencies) { }

  public readPageName(): Rule34PageName | null {
    const page = readQueryParam("page");

    if (page === "favorites") {
      return "favorites";
    }

    if (page === "post" && readQueryParam("s") === "list") {
      return "postList";
    }
    return null;
  }

  public readFavoritesOwnerId(): string {
    return readQueryParam("id") ?? "";
  }

  public isFirstFavoritesPage(): boolean {
    const pageOffset = readQueryParam("pid");
    return this.readPageName() === "favorites" && (pageOffset === null || pageOffset === "0");
  }

  public readSearchQuery(): string {
    return readQueryParam("tags") ?? "";
  }

  public readPostListPageIndex(): number {
    return Math.round(readPageOffset() / RULE34_PAGE_SIZE.postList);
  }

  public readUserId(): string {
    return readMyFavoritesUserId() || this.readOwnFavoritesUserId() || readUserIdCookie();
  }

  public hasRemoveButtons(): boolean {
    return document.querySelector(REMOVE_BUTTON_SELECTOR) !== null;
  }

  public readColorScheme(): ColorScheme {
    return readCookie("theme") === "dark" ? "dark" : "light";
  }

  public isAiFilterEnabled(): boolean {
    return readCookie("filter_ai") === "1";
  }

  public readTagBlacklist(): string[] {
    let tags = readCookie("tag_blacklist");

    for (let i = 0; i < TAG_BLACKLIST_ENCODINGS; i += 1) {
      tags = decodeURIComponent(tags);
    }
    return tags.split(/\s+/).filter(tag => tag !== "");
  }

  public setColorScheme(colorScheme: ColorScheme): void {
    document.cookie = `theme=${colorScheme}; max-age=${COOKIE_LIFETIME_SECONDS}; path=/`;
    swapNativeStylesheet(colorScheme);
    this.drawPageTheme();
  }

  public setTheme(themeDefinition: ThemeDefinition): void {
    this.themeDefinition = themeDefinition;
    this.drawPageTheme();
  }

  public clearTheme(): void {
    this.themeDefinition = null;
    this.drawPageTheme();
  }

  public setChromeColor(color: string): void {
    const existingThemeColorMeta = document.head.querySelector<HTMLMetaElement>("meta[name=theme-color]");
    const themeColorMeta = existingThemeColorMeta ?? document.createElement("meta");

    themeColorMeta.name = "theme-color";
    themeColorMeta.content = color;

    if (existingThemeColorMeta === null) {
      document.head.append(themeColorMeta);
    }
    document.documentElement.style.background = color;
    document.body.style.background = color;
  }

  public setHeaderVisible(visible: boolean): void {
    const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);

    if (header !== null) {
      header.style.display = visible ? "" : "none";
    }
  }

  public setHeaderSticky(sticky: boolean): void {
    const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);

    if (header !== null) {
      header.style.position = sticky ? "sticky" : "";
      header.style.top = sticky ? "0" : "";
      header.style.zIndex = sticky ? "1" : "";
      header.style.backgroundColor = sticky ? "var(--c-bg)" : "";
    }
  }

  public setPaginatorVisible(visible: boolean): void {
    const paginator = document.querySelector<HTMLElement>(PAGINATOR_SELECTOR);

    if (paginator !== null) {
      paginator.style.display = visible ? "" : "none";
    }
  }

  public setSidebarVisible(visible: boolean): void {
    const sidebar = document.querySelector<HTMLElement>(POST_LIST_SIDEBAR_SELECTOR);

    if (sidebar !== null) {
      sidebar.style.display = visible ? "" : "none";
    }
  }

  public addSidebarSwitch({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: (checked: boolean) => void }): void {
    const sidebarSwitches = document.querySelector<HTMLElement>(SIDEBAR_SWITCHES_SELECTOR);

    if (sidebarSwitches === null) {
      return;
    }
    const sidebarSwitch = document.createElement("li");
    const labelElement = document.createElement("label");
    const switchElement = document.createElement("span");
    const checkbox = document.createElement("input");
    const slider = document.createElement("span");
    const alignment = document.createElement("style");

    alignment.textContent = SIDEBAR_SWITCHES_CSS;
    document.head.append(alignment);
    switchElement.className = "switch";
    checkbox.type = "checkbox";
    checkbox.className = "toggleSwitch";
    checkbox.checked = checked;
    slider.className = "slider";
    checkbox.addEventListener("change", () => onToggle(checkbox.checked));
    switchElement.append(checkbox, slider);
    labelElement.append(`${label} `, switchElement);
    sidebarSwitch.append(labelElement);
    sidebarSwitches.append(sidebarSwitch);
  }

  public keepPaginator(pageIndex: number, paginator: HTMLElement | null): void {
    if (paginator !== null) {
      this.postListPaginators.set(pageIndex, paginator);
    }
  }

  public reflectPostListPage(pageIndex: number): void {
    const paginator = this.postListPaginators.get(pageIndex);

    if (paginator !== undefined) {
      replacePaginator(paginator);
    }
    setPageOffset(pageIndex * RULE34_PAGE_SIZE.postList);
  }

  public clearNativePage(): void {
    removeNativeContent();
    removeHeaderMargin();
    removeUnusedScripts();
    releaseUnusedGlobals(this.dependencies.pageWindow);
  }

  public claimPostListContent(): HTMLElement | null {
    const postList = document.querySelector<HTMLElement>(POST_LIST_SELECTOR);

    if (postList === null) {
      return null;
    }
    const paginator = postList.querySelector<HTMLElement>(PAGINATOR_SELECTOR);
    const content = document.createElement("div");
    const claimed = document.createElement("div");

    paginator?.remove();
    content.className = POST_LIST_CONTENT_CLASS;
    content.style.flex = "1";
    postList.style.paddingTop = moveHeaderMargin();
    overlayScrollbar();
    content.append(claimed);

    if (paginator !== null) {
      content.append(paginator);
    }
    postList.querySelectorAll(POST_LIST_NATIVE_CHILDREN_SELECTOR).forEach(purgeNativeContent);
    postList.append(content);
    return claimed;
  }

  private readOwnFavoritesUserId(): string {
    return this.hasRemoveButtons() ? this.readFavoritesOwnerId() : "";
  }

  private drawPageTheme(): void {
    if (this.themeDefinition === null) {
      this.pageThemeStyle?.remove();
      this.pageThemeStyle = null;
      return;
    }
    const { lightColors: lightThemeColors, darkColors: darkThemeColors } = this.themeDefinition;

    if (this.pageThemeStyle === null) {
      this.pageThemeStyle = document.createElement("style");
      document.head.append(this.pageThemeStyle);
    }
    const themeColors = this.readColorScheme() === "dark" ? darkThemeColors : lightThemeColors;

    this.pageThemeStyle.textContent = describePageTheme(themeColors);
  }
}

function describePageTheme({ surface, sunken, text, muted, accent }: ThemeColors): string {
  const highlight = `color-mix(in srgb, ${accent} ${HIGHLIGHT_ACCENT_SHARE}, ${surface})`;
  const siteColors = [
    ["--c-bg", surface],
    ["--c-bg-alt", sunken],
    ["--c-bg-deep", sunken],
    ["--c-bg-highlight", highlight],
    ["--c-bg-overlay", surface],
    ["--c-text", text],
    ["--c-text-soft", muted],
    ["--c-link", accent],
    ["--c-link-soft", accent]
  ];
  return [
    `* { ${siteColors.map(([name, color]) => `${name}: ${color} !important;`).join(" ")} }`,
    `${HEADER_BACKGROUND_SELECTOR} { background-color: ${surface} !important; }`,
    `${CURRENT_NAV_TAB_SELECTOR} { background: ${highlight} !important; }`,
    `${HEADER_TEXT_SELECTOR} { color: ${accent} !important; }`
  ].join("\n");
}

function readQueryParam(name: string): string | null {
  return new URL(location.href).searchParams.get(name);
}

function readPageOffset(): number {
  const offset = Number(readQueryParam("pid"));
  return Number.isInteger(offset) && offset > 0 ? offset : 0;
}

function readMyFavoritesUserId(): string {
  const href = document.querySelector(MY_FAVORITES_SELECTOR)?.getAttribute("href") ?? "";
  return new URLSearchParams(href.split("?")[1] ?? "").get("id") ?? "";
}

function readUserIdCookie(): string {
  return USER_ID_COOKIE.exec(readCookie("r34_uid"))?.[1] ?? "";
}

function readCookie(key: string): string {
  const prefix = `${key}=`;
  const cookie = document.cookie.split(";").map(entry => entry.trimStart()).find(entry => entry.startsWith(prefix));
  return cookie === undefined ? "" : cookie.substring(prefix.length);
}

function swapNativeStylesheet(colorScheme: ColorScheme): void {
  const stylesheet = document.querySelector<HTMLLinkElement>(NATIVE_STYLESHEET_SELECTOR);
  const href = stylesheet?.getAttribute("href") ?? null;

  if (stylesheet === null || href === null) {
    return;
  }
  const swappedHref = href.replace(NATIVE_STYLESHEET_NAME, (_name, platform: string) => `${platform}${colorScheme === "dark" ? "-dark" : ""}.css`);

  if (swappedHref !== href) {
    stylesheet.setAttribute("href", swappedHref);
  }
}

function setPageOffset(offset: number): void {
  const url = new URL(location.href);

  url.searchParams.set("pid", String(offset));
  history.replaceState(null, "", url);
}

function replacePaginator(paginator: HTMLElement): void {
  const current = document.querySelector<HTMLElement>(PAGINATOR_SELECTOR);

  if (current === null || current === paginator) {
    return;
  }
  paginator.style.display = current.style.display;
  current.replaceWith(paginator);
}

function removeNativeContent(): void {
  const content = document.querySelector<HTMLElement>(NATIVE_CONTENT_SELECTOR);

  if (content !== null) {
    purgeNativeContent(content);
  }
}

function moveHeaderMargin(): string {
  const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);

  if (header === null) {
    return "";
  }
  const headerMargin = getComputedStyle(header).marginBottom;

  header.style.marginBottom = "0";
  return headerMargin;
}

function overlayScrollbar(): void {
  document.documentElement.style.width = "100vw";
  document.body.style.overflowX = "clip";
}

function removeHeaderMargin(): void {
  const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);

  if (header !== null) {
    header.style.marginBottom = "0";
  }
}

function purgeNativeContent(content: Element): void {
  for (const element of content.querySelectorAll("*")) {
    stripAttributes(element);
    element.remove();
  }
  stripAttributes(content);
  content.remove();
}

function stripAttributes(element: Element): void {
  for (const name of [...element.getAttributeNames()]) {
    element.removeAttribute(name);
  }
}

function removeUnusedScripts(): void {
  for (const script of document.querySelectorAll("script")) {
    if (UNUSED_SCRIPT.test(script.src)) {
      script.remove();
    }
  }
}

function releaseUnusedGlobals(pageWindow: Window): void {
  for (const global of UNUSED_GLOBALS) {
    try {
      delete (pageWindow as unknown as Record<string, unknown>)[global];
    } catch (error) {
      console.error(error);
    }
  }
}
