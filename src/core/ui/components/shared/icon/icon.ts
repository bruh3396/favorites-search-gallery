import { Reactive, currentDocument } from "@/core/ui/h/h";
import { SVG_NAMESPACE } from "@/core/ui/svg/svg_namespace";
import { effect } from "@/core/utils/reactive/signal";

const HEART_TOP_PATH = "a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5";
const HEART_PATH = `M2 9.5${HEART_TOP_PATH}c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5`;
const SIGNAL_LOW_PATH = "M6 20v-4";
const SIGNAL_MEDIUM_PATH = `${SIGNAL_LOW_PATH}M12 20v-9`;

const ICON_PATHS = {
  add: "M12 5v14M5 12h14",
  addSmall: "M12 6V18M6 12H18",
  alignCenter: "M4 6h16M7 12h10M5 18h14",
  alignLeft: "M4 6h16M4 12h10M4 18h14",
  arrowDown: "M12 5v14M5 12l7 7 7-7",
  arrowDownUp: "M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4",
  arrowRightToLine: "M17 12H3M11 18l6-6l-6-6M21 5v14",
  arrowUp: "M12 19V5M5 12l7-7 7 7",
  arrowUpLeft: "M17 17L7 7M7 15V7h8",
  bolt: "M13 3L5 13h6l-1 8l8-10h-6z",
  bookmark: "M19 21l-7-4l-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z",
  check: "M20 6L9 17l-5-5",
  chevronDown: "M6 9l6 6l6-6",
  chevronLeft: "M15 18l-6-6l6-6",
  chevronLeftLarge: "M15 5l-7 7 7 7",
  chevronRight: "M9 18l6-6l-6-6",
  chevronRightLarge: "M9 5l7 7-7 7",
  chevronsUpDown: "M7 9l5-5 5 5M7 15l5 5 5-5",
  close: "M7 7l10 10M17 7L7 17",
  columns2: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 4v16",
  closeLarge: "M6 6l12 12M18 6L6 18",
  copy: "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2",
  download: "M12 4v11M7 10l5 5l5-5M5 20h14",
  exitFullscreen: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  fileText: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  github: "M12 1C5.923 1 1 5.923 1 12c0 4.867 3.149 8.979 7.521 10.436.55.096.756-.234.756-.522 0-.261-.014-1.127-.014-2.049-2.764.509-3.479-.674" +
    "-3.699-1.292-.124-.316-.66-1.292-1.127-1.554-.385-.206-.935-.715-.014-.729.866-.014 1.485.797 1.691 1.127.99 1.664 2.571 1.196 3.204" +
    ".908.096-.715.385-1.196.701-1.471-2.448-.275-5.005-1.224-5.005-5.431 0-1.196.426-2.186 1.127-2.956-.11-.275-.495-1.403.11-2.915 0 0 " +
    ".921-.289 3.025 1.127.88-.247 1.815-.371 2.75-.371.935 0 1.87.124 2.75.371 2.104-1.43 3.025-1.127 3.025-1.127.605 1.513.22 2.64.11 " +
    "2.915.701.77 1.127 1.746 1.127 2.956 0 4.221-2.571 5.156-5.019 5.431.399.344.743 1.004.743 2.035 0 1.471-.014 2.654-.014 3.025 0 .289" +
    ".206.633.756.522A11.018 11.018 0 0 0 23 12c0-6.077-4.923-11-11-11z",
  grid2x2: "M2.5 2.5h7v7h-7zM14.5 2.5h7v7h-7zM2.5 14.5h7v7h-7zM14.5 14.5h7v7h-7z",
  grid3x3: "M2.5 2.5h4v4h-4zM10 2.5h4v4h-4zM17.5 2.5h4v4h-4zM2.5 10h4v4h-4zM10 10h4v4h-4zM17.5 10h4v4h-4z" +
    "M2.5 17.5h4v4h-4zM10 17.5h4v4h-4zM17.5 17.5h4v4h-4z",
  hash: "M4 9h16M4 15h16M10 3L8 21M16 3l-2 18",
  heart: HEART_PATH,
  heartFilled: HEART_PATH,
  help: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M9.5 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2-2.3 3.5M12 17h.01",
  heartPlus: `M14.479 19.374l-.971.939a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5${HEART_TOP_PATH}a5.2 5.2 0 0 1-.219 1.49M15 15h6M18 12v6`,
  history: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v5l3 2",
  image: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 15l4-4l4 4l3-3l5 5M15 9h.01",
  imageSearch: "M5 4h14a1 1 0 0 1 1 1v6M4 15l4-4l4 4M5 4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7M15 9h.01M21.5 18a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0" +
    "M20.5 20.5l2 2",
  infinite: "M12 12c-2-2.7-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.5 4 5.5 4a4 4 0 0 0 0-8c-2 0-3.5 1.3-5.5 4z",
  info: "M20.5 12a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M12 11v5M12 8h.01",
  keyboard: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" +
    "M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10",
  layoutColumn: "M2.25 2.25H6.75V12.75H2.25zM2.25 15.75H6.75V21.75H2.25zM9.75 2.25H14.25V6.75H9.75zM9.75 9.75H14.25V21.75H9.75z" +
    "M17.25 2.25H21.75V15.75H17.25zM17.25 18.75H21.75V21.75H17.25z",
  layoutGrid: "M3.75 3.75H9.75V11.25H3.75zM14.25 3.75H20.25V8.25H14.25zM3.75 14.25H9.75V20.25H3.75zM14.25 14.25H20.25V17.25H14.25z",
  layoutFlow: "M2.25 2.25H6.75V9.75H2.25zM9.75 3.75H14.25V8.25H9.75zM17.25 2.25H21.75V9.75H17.25z" +
    "M2.25 15.75H6.75V20.25H2.25zM9.75 14.25H14.25V21.75H9.75zM17.25 15.75H21.75V20.25H17.25z",
  layoutRow: "M2.25 2.25H12.75V6.75H2.25zM15.75 2.25H21.75V6.75H15.75zM2.25 9.75H6.75V14.25H2.25zM9.75 9.75H21.75V14.25H9.75z" +
    "M2.25 17.25H9.75V21.75H2.25zM12.75 17.25H21.75V21.75H12.75z",
  layoutSquare: "M2.25 2.25H6.75V6.75H2.25zM9.75 2.25H14.25V6.75H9.75zM17.25 2.25H21.75V6.75H17.25z" +
    "M2.25 9.75H6.75V14.25H2.25zM9.75 9.75H14.25V14.25H9.75zM17.25 9.75H21.75V14.25H17.25z" +
    "M2.25 17.25H6.75V21.75H2.25zM9.75 17.25H14.25V21.75H9.75zM17.25 17.25H21.75V21.75H17.25z",
  layers: "M12 3l10 5-10 5-10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5",
  linesWrapped: "M4 7h6M13 7h7M4 12h9M16 12h4M4 17h4M11 17h9",
  listFilter: "M2 6h20M6 12h12M10 18h4",
  listIndented: "M4 5h6M8 9.5h12M4 14.5h6M8 19h12",
  locate: "M2 12h3M19 12h3M12 2v3M12 19v3M19 12a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  logo: "M20.6 5.98A10.5 10.5 0 1 0 22.5 12H19.5M7.13 15.75V8.25H10.88M7.13 12H10.13" +
    "M16.2 9.6C15.9 8.7 15.15 8.25 14.25 8.25C13.05 8.25 12.3 8.93 12.3 10.13C12.3 11.32 13.28 11.7 14.32 12" +
    "C15.53 12.3 16.35 12.75 16.35 13.95C16.35 15.15 15.45 15.75 14.25 15.75C13.2 15.75 12.45 15.3 12.15 14.4",
  moon: "M12 3a6 6 0 0 0 9 9a9 9 0 1 1-9-9z",
  menu: "M5 9h14M5 15h9",
  message: "M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  more: "M3.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M5 12h.01M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 12h.01" +
    "M17.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M19 12h.01",
  panelLeft: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16",
  panelTop: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM2 9h20",
  pause: "M9 5v14M15 5v14",
  pencil: "M21.17 6.81a2.82 2.82 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5zM15 5l4 4",
  play: "M8 5.5v13l10-6.5z",
  rotateCcw: "M3 12a9 9 0 1 0 9-9a9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M16 16l4 4",
  settings: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1" +
    "a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20" +
    "a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08" +
    "a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4" +
    "a2 2 0 0 0-2-2zM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  signalHigh: `${SIGNAL_MEDIUM_PATH}M18 20V6`,
  signalLow: SIGNAL_LOW_PATH,
  signalMedium: SIGNAL_MEDIUM_PATH,
  star: "M12 2.5l2.9 5.9l6.6 1l-4.75 4.6l1.1 6.5L12 17.4l-5.85 3.1l1.1-6.5L2.5 9.4l6.6-1z",
  squareCheckBig: "M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344M9 11l3 3L22 4",
  subtract: "M5 12h14",
  subtractSmall: "M6 12H18",
  sun: "M10.5 7.5H13.5L16.5 10.5V13.5L13.5 16.5H10.5L7.5 13.5V10.5zM12 3V4.5M12 19.5V21M3 12H4.5M19.5 12H21" +
    "M6 6L4.5 4.5M18 6L19.5 4.5M6 18L4.5 19.5M18 18L19.5 19.5",
  tag: "M3 12V4h8l10 10-8 8zM8.5 8a1 1 0 1 1-2 0a1 1 0 1 1 2 0",
  textLarge: "M15.3 17.5l2.79-8.06a1.12 1.12 0 0 1 2.12 0L23 17.5M16.07 15.3h6.16M1 17.5l4.44-10.66a.55.55 0 0 1 1.01 0L10.9 17.5M2.43 14.2h7.04",
  textMedium: "M14.7 16.5l2.29-6.6a.92.92 0 0 1 1.74 0L21 16.5M15.33 14.7h5.04M3 16.5l3.64-8.72a.45.45 0 0 1 .83 0L10.9 16.5M4.17 13.8h5.76",
  textSmall: "M14.25 15.75l1.91-5.5a.77.77 0 0 1 1.45 0L19.5 15.75M14.78 14.25h4.2M4.5 15.75l3.03-7.27a.38.38 0 0 1 .69 0L10.5 15.75M5.48 13.5h4.8",
  trash: "M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  user: "M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0",
  volume: "M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  volumeOff: "M11 5L6 9H3v6h3l5 4zM16 9l5 6M21 9l-5 6",
  zoomIn: "M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M16 16l4 4M8 11h6M11 8v6",
  zoomOut: "M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M16 16l4 4M8 11h6"
} as const;

export type Icon = keyof typeof ICON_PATHS;

const FILLED_ICONS: ReadonlySet<Icon> = new Set(["heartFilled", "grid2x2", "grid3x3", "github"]);

export function createIcon(icon: Reactive<Icon>, className: string): SVGSVGElement {
  const ownerDocument = currentDocument();
  const svg = ownerDocument.createElementNS(SVG_NAMESPACE, "svg");
  const path = ownerDocument.createElementNS(SVG_NAMESPACE, "path");
  const draw = (currentIcon: Icon): void => {
    path.setAttribute("d", ICON_PATHS[currentIcon]);

    if (FILLED_ICONS.has(currentIcon)) {
      path.setAttribute("fill", "currentColor");
    } else {
      path.removeAttribute("fill");
    }
  };

  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");

  if (typeof icon === "string") {
    draw(icon);
  } else {
    effect(() => draw(icon.value));
  }
  svg.append(path);
  return svg;
}
