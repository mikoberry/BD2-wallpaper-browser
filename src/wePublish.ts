/**
 * Browser-only Wallpaper Engine publisher for the BD2 asset browser.
 *
 * The old Node server wrote a built bundle into a fixed WE projects folder.
 * A page cannot do that silently, so the user picks the WE projects directory
 * once through the File System Access API (the browser remembers it). Browsers
 * without showDirectoryPicker (Firefox/Safari) get a ZIP fallback instead.
 */

import { t } from "./i18n";
import type { BundleEntry } from "./types";

const ENGINE_OWNED = ["workshopid", "version", "snapshotformat", "snapshotoverlay"];
const PREVIEW_NAMES = ["preview.gif", "preview.jpg", "preview.png"];

const DESCRIPTION = [
    "《棕色尘埃 2》角色动态壁纸：Spine 立绘 + 对应场景背景，可叠加时钟、音频频谱、专辑卡、氛围粒子与指针特效。",
    "BrownDust 2 live wallpaper: Spine character art over its matching scene, with optional clock, audio spectrum, album card, ambient particles and pointer effects.",
    "本壁纸主要针对 1080p 16:9 屏幕设计，其他分辨率可在设置中自行调整构图。",
    "Designed primarily for 1080p 16:9 screens; other aspect ratios can be tuned in the settings.",
];

const FOLLOW_BANNER =
    "<center>" +
    '<h3><b><font color=#FFC83D>⚙️ Click the settings button in the bottom-right corner to customize ⚙️</font></b></h3>' +
    '<h3><b><font color=#FFC83D>⚙️ 点击页面右下角设置按钮可以自定义设置 ⚙️</font></b></h3>' +
    "<hr>" +
    '<img src="https://github.com/mikoberry.png?size=140" width="140" alt="mikoberry" />' +
    "<h4>✨ 喜欢这款壁纸的话，别忘了点个赞和订阅哦！❤️</h4>" +
    "<h5>👍 🔔</h5>" +
    "<h5>🌟 你的每一个赞、每一次订阅，都是我持续创作、分享更多壁纸的动力！💖</h5>" +
    "<h4>🎀 感谢每一份支持！</h4>" +
    "</center><hr><center>" +
    "<h4>✨ If you enjoy this wallpaper, don't forget to Like &amp; Subscribe! ❤️</h4>" +
    "<h5>👍 🔔</h5>" +
    "<h5>🌟 Every like and every subscribe is what keeps me creating and sharing more wallpapers! 💖</h5>" +
    "<h4>🎀 Thank you for every bit of support!</h4>" +
    "</center>";

/** Translations for the "Show Setting Button" property toggle in WE's面板. */
const LOCALIZATION: Record<string, Record<string, string>> = {
    "en-us": { user_setting: "Show Setting Button" },
    "zh-chs": { user_setting: "显示设置按钮" },
    "ja-jp": { user_setting: "設定ボタンを表示" },
    "ko-kr": { user_setting: "설정 버튼 표시" },
};

/** The bool toggle labelled by the `user_setting` localization token. */
const SETTING_PROPERTY = { index: 0, order: 100, text: "user_setting", type: "bool", value: true };

const SECTION_ABOUT = "<hr><h3>ℹ️ 关于 About</h3>";
const CREDITS =
    "二次元角色立绘壁纸，基于 Spine 模型。" +
    "<br/><h6>非官方同人作品，角色与素材版权归原作所有。Fan-made and unofficial — all character assets belong to their respective owners.</h6>";

type Json = Record<string, unknown>;

function sortKeys(object: Json): Json {
    const out: Json = {};
    for (const key of Object.keys(object).sort()) {
        if (object[key] !== undefined) out[key] = object[key];
    }
    return out;
}

/** Mirror of wallkit's defineProject() for the manifest we generate. */
function generatedProject(title: string, preview: string): Json {
    return sortKeys({
        file: "index.html",
        title,
        description: DESCRIPTION.join("\n\n"),
        preview,
        tags: ["Anime"],
        type: "Web",
        general: {
            supportsaudioprocessing: true,
            localization: LOCALIZATION,
            properties: {
                schemecolor: {
                    order: 0,
                    text: "ui_browse_properties_scheme_color",
                    type: "color",
                    value: "0 0 0",
                },
                setting: SETTING_PROPERTY,
                followBanner: { index: 1, order: 101, text: FOLLOW_BANNER, type: "text", value: false },
                sectionAbout: { index: 2, order: 102, text: SECTION_ABOUT, type: "text", value: false },
                credits: { index: 3, order: 103, text: CREDITS, type: "text", value: false },
            },
        },
    });
}

/** Mirror of wallkit's mergeProject(): generated wins, editor keys survive. */
function mergeProject(existing: Json | null, generated: Json): Json {
    const base: Json = existing && typeof existing === "object" ? existing : {};
    const baseGeneral = (base.general && typeof base.general === "object" ? base.general : {}) as Json;
    const genGeneral = (generated.general || {}) as Json;
    const merged: Json = { ...base };
    for (const [key, value] of Object.entries(generated)) {
        if (key === "general" || value === undefined) continue;
        merged[key] = value;
    }
    // localization lives under `general` too — wallkit's mergeProject drops it,
    // so merge it here per-language: generated translations win, any extra keys
    // or languages the user added in WE survive.
    const baseLoc = (baseGeneral.localization as Record<string, Json>) || {};
    const genLoc = (genGeneral.localization as Record<string, Json>) || {};
    const localization: Record<string, Json> = { ...baseLoc };
    for (const [lang, block] of Object.entries(genLoc)) {
        localization[lang] = { ...(baseLoc[lang] || {}), ...block };
    }
    merged.general = {
        localization,
        properties: { ...((baseGeneral.properties as Json) || {}), ...((genGeneral.properties as Json) || {}) },
        supportsaudioprocessing:
            genGeneral.supportsaudioprocessing ?? baseGeneral.supportsaudioprocessing ?? true,
    };
    for (const key of ENGINE_OWNED) {
        if (base[key] !== undefined) merged[key] = base[key];
    }
    return sortKeys(merged);
}

export function projectText(existing: Json | null, title: string, preview: string): string {
    const merged = mergeProject(existing, generatedProject(title, preview));
    const general = merged.general as Json;
    const properties = general.properties as Json;
    // Drop the single-block property used by older generated projects;
    // mergeProject keeps unknown keys by design.
    if (properties.hint) delete properties.hint;
    return `${JSON.stringify(merged, null, 2)}\n`;
}

export function supported(): boolean {
    return typeof window.showDirectoryPicker === "function";
}

function sizeOf(data: Uint8Array | string): number {
    if (typeof data.length === "number") return data.length;
    if (data instanceof Uint8Array) return data.byteLength;
    return new Blob([data]).size;
}

async function readJson(dir: FileSystemDirectoryHandle, name: string): Promise<Json | null> {
    try {
        const handle = await dir.getFileHandle(name);
        const text = await (await handle.getFile()).text();
        return text.trim() ? (JSON.parse(text) as Json) : null;
    } catch {
        return null;
    }
}

async function writeEntry(dir: FileSystemDirectoryHandle, name: string, data: Uint8Array | string): Promise<void> {
    const parts = String(name).split("/").filter(Boolean);
    if (!parts.length) return;
    let target = dir;
    for (const part of parts.slice(0, -1)) {
        target = await target.getDirectoryHandle(part, { create: true });
    }
    const file = await target.getFileHandle(parts[parts.length - 1], { create: true });
    const writable = await file.createWritable();
    try {
        await writable.write(data);
    } finally {
        await writable.close();
    }
}

export interface PublishResult {
    rootName: string;
    dirName: string;
    written: number;
    bytes: number;
    preview: string;
}

/** Publish into `<projects>/<id>-lite`, preserving thumbnails and engine keys. */
export async function publish(args: {
    id: string;
    title: string;
    entries: BundleEntry[];
    onLog?: (line: string) => void;
}): Promise<PublishResult> {
    const { id, title, entries, onLog } = args;
    if (!supported()) {
        throw new Error(t("app.weUnsupported"));
    }
    onLog?.(t("app.wePickDir"));
    // Must be called directly from the click handler's user activation.
    const root = await window.showDirectoryPicker({ id: "bd2-we-projects", mode: "readwrite" });
    const dirName = `${id}-lite`;
    const dir = await root.getDirectoryHandle(dirName, { create: true });

    // Decide before writing — once dist files land the original thumbnail is gone.
    let hadPreview = "";
    for (const name of PREVIEW_NAMES) {
        try { await dir.getFileHandle(name); hadPreview = name; break; } catch { /* absent */ }
    }
    const preview = hadPreview || "preview.gif";

    let written = 0;
    let bytes = 0;
    for (const entry of entries) {
        if (PREVIEW_NAMES.includes(entry.name)) continue;
        await writeEntry(dir, entry.name, entry.data);
        written++;
        bytes += sizeOf(entry.data);
        if (written % 10 === 0) {
            onLog?.(t("app.weWriting", { n: written }));
        }
    }
    await writeEntry(dir, "project.json", projectText(await readJson(dir, "project.json"), title, preview));

    return {
        rootName: root.name,
        dirName,
        written: written + 1,
        bytes,
        preview: hadPreview,
    };
}

/** Fallback for browsers without the File System Access API. */
export function zipEntries(entries: BundleEntry[], title: string, id: string): BundleEntry[] {
    const prefix = `${id}-lite/`;
    return [
        ...entries.map((e) => ({ name: prefix + e.name, data: e.data })),
        { name: `${prefix}project.json`, data: projectText(null, title, "preview.gif") },
    ];
}
