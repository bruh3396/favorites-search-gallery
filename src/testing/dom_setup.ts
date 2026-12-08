if (!("FontFace" in globalThis)) {
  Object.defineProperty(globalThis, "FontFace", { value: class { }, configurable: true, writable: true });
}

for (const method of ["showPopover", "hidePopover"] as const) {
  if (!(method in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, method, { value: (): void => undefined, configurable: true, writable: true });
  }
}

if (!("fonts" in document)) {
  Object.defineProperty(document, "fonts", { value: new Set(), configurable: true });
}
