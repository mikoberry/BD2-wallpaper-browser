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

function configFor(
    code: CodeLayer,
    id: string,
    overlay: Record<string, unknown> | null,
    composition: Record<string, unknown> | null,
): string {
    let config: Record<string, unknown> = {};
    try { config = JSON.parse(code["wallpaper.config.json"] || "{}") as Record<string, unknown>; } catch { /* ignore */ }
    // Tag the bundle with its skin id so the wallpaper namespaces localStorage
    // by skin — two exported skins on the same origin must not share settings.
    config.skinId = id;
    // Fold back whatever was chosen in a previous preview tab (posted to us
    // and held in memory) so reopening a preview restores the same look/voice
    // instead of falling back to the shipped factory config (empty overlay).
    const merged = mergeRecord(config.composition, composition);
    merged.defaultCharacter = id;
    merged.defaultLoop = 1;
    merged.autoplay = true; // preview always plays on open; not user-configurable here
    config.composition = merged;
    if (overlay) config.overlay = mergeRecord(config.overlay, overlay);
    return `${JSON.stringify(config, null, 2)}\n`;
}

/** @returns blob URL of the preview document.
 *  `debug` opts the page into the debug dock. It is injected as a global flag
 *  instead of a URL query because appending `?debug=1` to a blob: URL makes the
 *  browser treat it as part of the opaque blob path (ERR_FILE_NOT_FOUND). */
export function open(
    id: string,
    entries: BundleEntry[],
    code: CodeLayer,
    debug = false,
    overlay: Record<string, unknown> | null = null,
    composition: Record<string, unknown> | null = null,
): string {
    // Each bundle file becomes a blob URL keyed by its relative path. The
    // wallpaper's own paths (data/..., assets/scenes/...) are used verbatim.
    const files: Record<string, string> = {};
    for (const entry of entries) {
        files[entry.name] = URL.createObjectURL(new Blob([entry.data as BlobPart]));
    }
    files["wallpaper.config.json"] = URL.createObjectURL(
        new Blob([configFor(code, id, overlay, composition)]),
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

    // The inlined shipped-config constant is what the app reads at runtime,
    // not wallpaper.config.json. Fold any choices posted back from a previous
    // preview tab into that constant so reopening restores the same look/voice
    // instead of falling back to the empty factory overlay.
    const app = bakeAppConfig(
        String(code["assets/app.js"] || ""), overlay, composition, id,
    );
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

const CONFIG_ENTRY = "wallpaper.config.json";
const APP_ENTRY = "assets/app.js";

/**
 * The wallpaper is a file:// build: at compile time it inlined the shipped
 * config into app.js as a JS object literal (`const yu={overlay:{...},...}`),
 * and at runtime it reads THAT constant — never wallpaper.config.json. So
 * writing the JSON file alone has no effect. We must fold preview choices into
 * the inlined literal too.
 *
 * The literal is loose JS (bare keys, `!0`/`!1`, `.45`), not strict JSON, so we
 * locate it by a stable marker and let `Function` parse it, then re-emit strict
 * JSON (which is valid JS). Everything we don't touch (transforms, defaults)
 * is preserved. If parsing ever fails after a wallpaper rebuild, we leave the
 * code untouched rather than ship a broken app.js.
 */
const SHIPPED_MARKER = 'overlay:{accent:"';

function findObjectEnd(text: string, start: number): number {
    let depth = 0;
    let inStr = false;
    let quote = "";
    let escaped = false;
    for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (inStr) {
            if (escaped) { escaped = false; continue; }
            if (ch === "\\") { escaped = true; continue; }
            if (ch === quote) inStr = false;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") { inStr = true; quote = ch; continue; }
        if (ch === "{") depth++;
        else if (ch === "}") {
            depth--;
            if (depth === 0) return i;
        }
    }
    return -1;
}

function bakeAppConfig(
    appJs: string,
    overlay: Record<string, unknown> | null,
    composition: Record<string, unknown> | null,
    skinId: string,
): string {
    if (!overlay && !composition && !skinId) return appJs;
    const markerAt = appJs.indexOf(SHIPPED_MARKER);
    if (markerAt < 0) return appJs;
    const brace = appJs.lastIndexOf("{", markerAt);
    const end = findObjectEnd(appJs, brace);
    if (brace < 0 || end < 0) return appJs;
    const literal = appJs.slice(brace, end + 1);
    let shipped: Record<string, unknown>;
    try {
        shipped = Function(`return (${literal})`)() as Record<string, unknown>;
        if (!shipped || typeof shipped !== "object") return appJs;
    } catch {
        return appJs;
    }
    if (skinId) shipped.skinId = skinId;
    if (overlay) shipped.overlay = mergeRecord(shipped.overlay, overlay);
    if (composition) shipped.composition = mergeRecord(shipped.composition, composition);
    const replacement = JSON.stringify(shipped);
    return appJs.slice(0, brace) + replacement + appJs.slice(end + 1);
}

function mergeRecord(
    base: unknown, patch: unknown,
): Record<string, unknown> {
    const out: Record<string, unknown> = base && typeof base === "object" && !Array.isArray(base)
        ? { ...(base as Record<string, unknown>) } : {};
    if (patch && typeof patch === "object" && !Array.isArray(patch)) {
        for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
            out[key] = value && typeof value === "object" && !Array.isArray(value)
                ? mergeRecord(out[key], value) : value;
        }
    }
    return out;
}

/**
 * Fold the choices made in the preview tab into the bundle's shipped defaults.
 * Two places are updated because the wallpaper reads both:
 *
 *   - wallpaper.config.json — the human-readable config file (kept in sync).
 *   - assets/app.js         — the inlined shipped-config constant that the
 *                             file:// build actually reads at runtime.
 *
 * We deliberately do NOT write localStorage: that is the user's own channel
 * (settings tuned in the wallpaper panel). The wallpaper deep-merges saved
 * localStorage values over these shipped defaults, so user edits still win:
 *   - shipped defaults = look/voice picked at export time
 *   - localStorage     = whatever the user changes while running it
 * "Restore initial settings" clears localStorage and falls back to these
 * baked-in defaults, so it now returns to what was chosen during preview.
 */
export function bakeConfig(
    entries: BundleEntry[],
    overlay: Record<string, unknown> | null,
    composition: Record<string, unknown> | null,
    skinId: string,
): BundleEntry[] {
    if (!overlay && !composition && !skinId) return entries;
    return entries.map((entry) => {
        if (entry.name === CONFIG_ENTRY) {
            let config: Record<string, unknown> = {};
            try { config = JSON.parse(String(entry.data) || "{}") as Record<string, unknown>; } catch { /* ignore */ }
            if (skinId) config.skinId = skinId;
            if (overlay) config.overlay = mergeRecord(config.overlay, overlay);
            if (composition) config.composition = mergeRecord(config.composition, composition);
            return { ...entry, data: `${JSON.stringify(config, null, 2)}\n` };
        }
        if (entry.name === APP_ENTRY) {
            return { ...entry, data: bakeAppConfig(String(entry.data), overlay, composition, skinId) };
        }
        return entry;
    });
}
