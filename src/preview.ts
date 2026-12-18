/**
 * Open a built single-character bundle in a new tab without a server.
 *
 * The wallpaper bundle resolves every asset through `fetch(<relative path>)`
 * against `document.baseURI`. In a blob: page that base is unusable, so we give
 * the page a harmless fake base and patch `fetch` to serve the already-loaded
 * entries from an in-memory map. Textures/audio decode exactly as in production.
 */

import type { BundleEntry, CodeLayer } from "./types";

const FAKE_BASE = "https://bd2.preview.local/";

function styleOf(html: string): string {
    const match = /<style>([\s\S]*?)<\/style>/i.exec(html || "");
    return match ? match[1] : "";
}

function configFor(code: CodeLayer, id: string): string {
    let config: Record<string, unknown> = {};
    try { config = JSON.parse(code["wallpaper.config.json"] || "{}") as Record<string, unknown>; } catch { /* ignore */ }
    const composition = (config.composition && typeof config.composition === "object"
        ? config.composition : {}) as Record<string, unknown>;
    composition.defaultCharacter = id;
    composition.defaultLoop = 1;
    composition.autoplay = true;
    config.composition = composition;
    return `${JSON.stringify(config, null, 2)}\n`;
}

/** @returns blob URL of the preview document.
 *  `debug` opts the page into the debug dock. It is injected as a global flag
 *  instead of a URL query because appending `?debug=1` to a blob: URL makes the
 *  browser treat it as part of the opaque blob path (ERR_FILE_NOT_FOUND). */
export function open(id: string, entries: BundleEntry[], code: CodeLayer, debug = false): string {
    // Each bundle file becomes a blob URL keyed by its relative path. The
    // wallpaper's own paths (data/..., assets/scenes/...) are used verbatim.
    const files: Record<string, string> = {};
    for (const entry of entries) {
        files[entry.name] = URL.createObjectURL(new Blob([entry.data as BlobPart]));
    }
    files["wallpaper.config.json"] = URL.createObjectURL(
        new Blob([configFor(code, id)]),
    );

    const shim = `
      (function () {
        var FILES = ${JSON.stringify(files)};
        var rawFetch = window.fetch.bind(window);
        window.fetch = function (input, init) {
          var href = typeof input === "string" ? input
            : (input && (input.href || input.url)) || String(input || "");
          var path = "";
          try {
            path = new URL(href, document.baseURI).pathname.replace(/^\\/+/, "");
          } catch (_) { /* not a URL we understand */ }
          if (Object.prototype.hasOwnProperty.call(FILES, path)) {
            return rawFetch(FILES[path], init);
          }
          return rawFetch(input, init);
        };
      })();
    `;

    const app = String(code["assets/app.js"] || "");
    const css = styleOf(code["index.html"]);
    // A blob URL cannot carry a query string: `blob:file:///uuid?debug=1` is
    // parsed as a different (nonexistent) blob. Inject a global flag instead;
    // the wallpaper's readDebugTabEnabled() picks it up. It must be set before
    // the app script runs.
    const debugFlag = debug ? "<script>window.__BD2_DEBUG__=true;</script>" : "";
    const html =
        '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<base href="' + FAKE_BASE + '">' +
        "<style>" + css + "</style>" +
        debugFlag +
        "<script>" + shim + "</script>" +
        "</head><body><div id=\"app\"></div>" +
        "<script>" + app + "</script>" +
        "</body></html>";

    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    // Keep blob URLs alive long enough for the tab to finish decoding assets.
    setTimeout(() => {
        for (const key of Object.keys(files)) URL.revokeObjectURL(files[key]);
        URL.revokeObjectURL(url);
    }, 5 * 60 * 1000);
    return url;
}

const OVERLAY_STORAGE_KEY = "bd2-wallpaper.overlay.v2";
const COMPOSITION_STORAGE_KEY = "bd2-wallpaper.composition";
const APP_SCRIPT_MARKER = '<script defer src="./assets/app.js"></script>';

/** Inject one or more localStorage writes before the deferred app.js so the
 *  wallpaper's loaders read them on first render. Values are double-stringified
 *  into quoted JS string literals (a single stringify yields a bare object that
 *  setItem() turns into "[object Object]"), and `<` is escaped so no value can
 *  close the inline script early. */
function bakeStorage(
    entries: BundleEntry[], values: Array<{ key: string; value: Record<string, unknown> }>,
): BundleEntry[] {
    if (!values.length) return entries;
    let scripts = "";
    for (const { key, value } of values) {
        const payload = JSON.stringify(JSON.stringify(value)).replace(/</g, "\\u003c");
        scripts += `<script>try{localStorage.setItem(${JSON.stringify(key)},${payload})}catch(e){}</script>\r\n  `;
    }
    return entries.map((entry) => {
        if (entry.name !== "index.html") return entry;
        const html = String(entry.data);
        if (!html.includes(APP_SCRIPT_MARKER)) return entry;
        return { ...entry, data: html.replace(APP_SCRIPT_MARKER, `${scripts}${APP_SCRIPT_MARKER}`) };
    });
}

/**
 * Bake the overlay the user picked in the preview dock into a bundle's
 * index.html. See bakeStorage for the double-stringify / escaping rationale.
 */
export function bakeOverlay(
    entries: BundleEntry[],
    overlay: Record<string, unknown> | null,
): BundleEntry[] {
    if (!overlay) return entries;
    return bakeStorage(entries, [{ key: OVERLAY_STORAGE_KEY, value: overlay }]);
}

/** Bake the voice + animation version chosen in preview into the bundle, so
 *  the wallpaper starts on the same tracks that were previewed. */
export function bakeComposition(
    entries: BundleEntry[],
    composition: Record<string, unknown> | null,
): BundleEntry[] {
    if (!composition) return entries;
    return bakeStorage(entries, [{ key: COMPOSITION_STORAGE_KEY, value: composition }]);
}
