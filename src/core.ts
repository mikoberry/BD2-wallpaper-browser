/**
 * Browser-only core for the BD2 asset browser.
 *
 * Everything the Node service used to do is done in the page:
 *   - CDN manifests/catalogs/scenes: fetch (the CDN sends ACAO *)
 *   - "downloaded" media: IndexedDB blobs keyed by their CDN URL
 *   - SHA-256 / byte checks: Web Crypto
 *   - single-character export: re-implement build-single's reference walk +
 *     dedupe in memory, then hand the entries to the browser ZIP writer
 *
 * The exported ZIP is byte-compatible with `dist-single/<id>-lite/` produced
 * by scripts/build-single.mjs: same dedupe, same JSON formatting, same hashes.
 */

import { t } from "./i18n";
import type {
    AssetFile, BundleEntry, CatalogData, CodeLayer, Config, DetailData, DownloadProgress,
    DownloadResult, IndexData, MediaEntry, PackageInfo, SceneData, SkinGroup, SkinItem, UrlRef,
    } from "./types";

const DB_NAME = "bd2-asset-browser";
const DB_VERSION = 2;
const STORE = "media";
const ALIAS_STORE = "aliases";
const FORMAT_JSON = (v: unknown): string => `${JSON.stringify(v, null, 2)}\n`;

// ---------------------------------------------------------------- indexeddb ----

interface BlobRecord {
    url: string;
    blob: Blob;
    bytes: number;
    sha256?: string;
    /** Last time this record was read/exported; older records are pruned first. */
    lastUsed?: number;
}

interface AliasRecord {
    url: string;      // alias CDN URL
    canonical: string; // URL of the blob actually stored in STORE
}

function recordBytes(r: BlobRecord): number {
    return typeof r.bytes === "number" ? r.bytes : (r.blob?.size ?? 0);
}

let dbPromise: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "url" });
                if (!db.objectStoreNames.contains(ALIAS_STORE)) db.createObjectStore(ALIAS_STORE, { keyPath: "url" });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    return dbPromise;
}

export async function putBlob(url: string, blob: Blob, meta: Partial<BlobRecord> = {}): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ url, blob, bytes: blob.size, ...meta });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

/** In-memory alias map, loaded once and refreshed whenever aliases are written. */
let aliasCache: Map<string, string> | null = null;
async function loadAliases(): Promise<Map<string, string>> {
    if (aliasCache) return aliasCache;
    const db = await openDb();
    const rows = await new Promise<AliasRecord[]>((resolve, reject) => {
        const req = db.transaction(ALIAS_STORE, "readonly").objectStore(ALIAS_STORE).getAll();
        req.onsuccess = () => resolve((req.result as AliasRecord[]) || []);
        req.onerror = () => reject(req.error);
    });
    aliasCache = new Map(rows.map((r) => [r.url, r.canonical]));
    return aliasCache;
}

/** Persist alias -> canonical mappings. Existing aliases for a group are replaced
 * on refresh; keys not present here are kept so other skins keep resolving. */
export async function putAliases(aliases: Map<string, string>): Promise<void> {
    if (!aliases.size) return;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(ALIAS_STORE, "readwrite");
        const store = tx.objectStore(ALIAS_STORE);
        for (const [url, canonical] of aliases) store.put({ url, canonical } satisfies AliasRecord);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
    if (aliasCache) for (const [url, canonical] of aliases) aliasCache.set(url, canonical);
}

/** Resolve an alias URL to the canonical URL whose blob we actually downloaded. */
export async function resolveUrl(url: string): Promise<string> {
    const aliases = await loadAliases();
    return aliases.get(url) ?? url;
}

async function rawGet(url: string): Promise<BlobRecord | null> {
    const db = await openDb();
    return new Promise<BlobRecord | null>((resolve, reject) => {
        const req = db.transaction(STORE, "readonly").objectStore(STORE).get(url);
        req.onsuccess = () => resolve((req.result as BlobRecord | undefined) || null);
        req.onerror = () => reject(req.error);
    });
}

export async function getBlob(url: string, touch = true): Promise<BlobRecord | null> {
    const canonical = await resolveUrl(url);
    const record = await rawGet(canonical);
    if (!record || !touch) return record;
    const touched: BlobRecord = { ...record, lastUsed: Date.now() };
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(touched);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
    return record;
}

export async function allBlobs(): Promise<BlobRecord[]> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
        req.onsuccess = () => resolve((req.result as BlobRecord[]) || []);
        req.onerror = () => reject(req.error);
    });
}

export async function deleteBlobs(urls: string[]): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        for (const url of urls) store.delete(url);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

export interface CacheStats {
    bytes: number;
    count: number;
}

export async function cacheStats(): Promise<CacheStats> {
    const all = await allBlobs();
    return { bytes: all.reduce((sum, r) => sum + recordBytes(r), 0), count: all.length };
}

export interface CachePruneOptions {
    limitBytes: number;
    keepUrls?: Iterable<string>;
    targetRatio?: number;
}

export interface CachePruneResult {
    beforeBytes: number;
    afterBytes: number;
    removedBytes: number;
    removed: number;
}

/**
 * Least-recently-used cache pruning. Records in `keepUrls` are never removed,
 * so the currently selected skin stays exportable while older skins are evicted.
 * Pruning stops once usage drops to `targetRatio` of the limit (80% by default).
 */
export async function pruneCache(options: CachePruneOptions): Promise<CachePruneResult> {
    const all = await allBlobs();
    const beforeBytes = all.reduce((sum, r) => sum + recordBytes(r), 0);
    const empty: CachePruneResult = { beforeBytes, afterBytes: beforeBytes, removedBytes: 0, removed: 0 };
    if (beforeBytes <= options.limitBytes) return empty;

    const keep = new Set(options.keepUrls ?? []);
    const target = options.limitBytes * (options.targetRatio ?? 0.8);
    const candidates = all
        .filter((r) => !keep.has(r.url))
        .sort((a, b) => (a.lastUsed ?? 0) - (b.lastUsed ?? 0));

    let bytes = beforeBytes;
    const toDelete: string[] = [];
    for (const record of candidates) {
        if (bytes <= target) break;
        toDelete.push(record.url);
        bytes -= recordBytes(record);
    }
    if (toDelete.length) await deleteBlobs(toDelete);

    return {
        beforeBytes,
        afterBytes: bytes,
        removedBytes: beforeBytes - bytes,
        removed: toDelete.length,
    };
}

/** Remove every cached media record. Used by the explicit "clear cache" action. */
export async function clearCache(): Promise<CachePruneResult> {
    const all = await allBlobs();
    const beforeBytes = all.reduce((sum, r) => sum + recordBytes(r), 0);
    if (all.length) await deleteBlobs(all.map((r) => r.url));
    // Alias map is only a pointer layer; drop it too so a fresh download rebuilds
    // clean mappings. Otherwise stale aliases would outlive their canonical blobs.
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(ALIAS_STORE, "readwrite");
        tx.objectStore(ALIAS_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
    aliasCache = new Map();
    return {
        beforeBytes,
        afterBytes: 0,
        removedBytes: beforeBytes,
        removed: all.length,
    };
}

// ---------------------------------------------------------------- crypto ----

export async function sha256(data: string | ArrayBuffer | Uint8Array): Promise<string> {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// -------------------------------------------------------------- utilities ----

/** Human-readable character name keyed by 6-digit standing id ("068092" -> "Valze: Ace Hunter"). */
export type StandingNames = Record<string, string>;

/** Cutscene labels in the CDN index are sometimes wrong (e.g. 068092 is mislabeled
 * "Valze: Dominant Santa" instead of its real name "Valze: Ace Hunter"). The standing
 * index carries the correct per-character label, so prefer it when we have a match. */
export function cutsceneNumber(id: string): string | null {
    const m = /^CutScene(\d+)/.exec(id || "");
    return m ? m[1] : null;
}

export function skinName(label: string | undefined, itemId?: string, standing?: StandingNames): string {
    if (itemId && standing) {
        const num = cutsceneNumber(itemId);
        if (num && standing[num]) return standing[num];
    }
    return String(label || "").replace(/\s*-\s*(Full cutscene|Loop(?:\s*\d+)?)\s*$/i, "").trim();
}

/** Costume portraits extracted from the game client (same 256x256 art as the wiki),
 * served through jsDelivr with ACAO *. A few files 403 on jsDelivr, so raw
 * GitHub is kept as a fallback. */
const THUMB_CDN = "https://cdn.jsdelivr.net/gh/Zormolo/Brown-Dust-2-Assets@main/assets/ui/costume_face";
const THUMB_RAW = "https://raw.githubusercontent.com/Zormolo/Brown-Dust-2-Assets/main/assets/ui/costume_face";
/** "Celia: The Curse" is 060401 in cutscenes / wiki but 101601 in standing-previews. */
const THUMB_OVERRIDES: Record<string, string> = {
    "060401": "https://static.wikitide.net/browndust2wiki/0/0a/Illust_inven_char060401.png",
};

export function thumbnailUrl(id: string | null): string | undefined {
    if (!id || !/^\d{6}$/.test(id)) return undefined;
    return THUMB_OVERRIDES[id] ?? `${THUMB_CDN}/illust_inven_char${id}.png`;
}

export function thumbnailFallbackUrl(id: string | null): string | undefined {
    if (!id || !/^\d{6}$/.test(id) || THUMB_OVERRIDES[id]) return undefined;
    return `${THUMB_RAW}/illust_inven_char${id}.png`;
}

/** Resolve a skin group to the 6-digit costume ID used by its standing/cutscene. */
export function groupThumbnailId(items: SkinItem[], standing: StandingNames): string | null {
    for (const item of items) {
        const num = cutsceneNumber(item.id);
        if (num && (standing[num] || THUMB_OVERRIDES[num])) return num;
    }
    return null;
}

export function groupSkins(index: IndexData, standing?: StandingNames): SkinGroup[] {
    const names = standing || {};
    const groups = new Map<string, SkinGroup>();
    for (const item of index.items || []) {
        const name = skinName(item.label, item.id, names) || item.id;
        if (!groups.has(name)) groups.set(name, { group: name, items: [] });
        groups.get(name)!.items.push({
            id: item.id, label: item.label, variant: item.variant, catalogUrl: item.catalogUrl,
        });
    }
    const result = [...groups.values()].sort((a, b) => a.group.localeCompare(b.group));
    for (const g of result) {
        const id = groupThumbnailId(g.items, names);
        const thumb = thumbnailUrl(id);
        if (thumb) g.thumb = thumb;
        const fallback = thumbnailFallbackUrl(id);
        if (fallback) g.thumbFallback = fallback;
    }
    return result;
}

function safeUrl(url: string): string {
    if (!url || url !== url.trim() || /^[a-z][a-z\d+.-]*:/i.test(url)
        || url.startsWith("/") || url.includes("\\") || url.split("/").includes("..")) {
        throw new Error(`Unsafe asset URL: ${url}`);
    }
    return url;
}

// -------------------------------------------------------------- browser api ----

export const DEFAULTS: Config = {
    base: "https://bd2l2dviewer.jelosus1.dev",
    concurrency: 6,
    langs: ["default", "JP", "JP_R18", "KR"],
};

export function loadConfig(): Config {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("bd2-asset-browser.config") || "{}") }; }
    catch { return { ...DEFAULTS }; }
}

export function saveConfig(value: Config): void {
    localStorage.setItem("bd2-asset-browser.config", JSON.stringify(value));
}

const jsonCache = new Map<string, unknown>();
/** Return a fresh copy so callers can't mutate the cached manifest. */
const cloneJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export async function fetchJson<T = unknown>(base: string, rel: string, refresh = false): Promise<T> {
    const url = `${base.replace(/\/+$/, "")}/${safeUrl(rel)}`;
    if (!refresh && jsonCache.has(url)) return cloneJson(jsonCache.get(url)) as T;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`fetch ${res.status}: ${url}`);
    const data = (await res.json()) as T;
    jsonCache.set(url, data);
    return cloneJson(data);
}

export async function getIndex(base: string, refresh = false): Promise<IndexData> {
    return fetchJson<IndexData>(base, "data/cutscene-previews.json", refresh);
}

/** Load the authoritative character names from standing-previews.json. Failure is
 * non-fatal: callers fall back to the (sometimes wrong) cutscene labels. */
export async function getStandingNames(base: string, refresh = false): Promise<StandingNames> {
    try {
        const data = await fetchJson<{ items?: Array<{ id: string; label: string }> }>(
            base, "data/standing-previews.json", refresh,
        );
        const names: StandingNames = {};
        for (const item of data.items || []) {
            if (/^\d{6}$/.test(item.id) && item.label) names[item.id] = item.label;
        }
        return names;
    } catch {
        return {};
    }
}

/** Walk index -> catalog -> scene for one group, annotate local status. */
export async function expandGroup(
    base: string, name: string, langs: string[], refresh = false,
): Promise<DetailData> {
    const index = await getIndex(base, refresh);
    const standing = await getStandingNames(base, refresh);
    const group = groupSkins(index, standing).find((g) => g.group === name);
    if (!group) throw new Error(`Unknown group: ${name}`);

    const files = new Map<string, AssetFile>();
    const scenes: AssetFile[] = [];
    for (const item of group.items) {
        files.set(item.catalogUrl, {
            url: item.catalogUrl, kind: "catalog", status: "missing", catalogId: item.id,
        });
        const catalog = await fetchJson<CatalogData>(base, item.catalogUrl, refresh);
        for (const catItem of catalog.items || []) {
            for (const option of catItem.options || []) {
                if (!option.sceneUrl) continue;
                const sceneFile: AssetFile = {
                    url: option.sceneUrl, sha256: option.sceneSha256,
                    kind: "scene", status: "missing", sceneId: catItem.id,
                };
                files.set(sceneFile.url, sceneFile);
                scenes.push(sceneFile);
            }
        }
    }
    // The cutscene and its loops reference identical media under different URL
    // paths (each scene lives in its own hash directory). Download one copy per
    // content hash and map every alias URL to that canonical URL, so a skin is
    // downloaded once instead of 2-3x. Export/preview still use the original
    // scene URLs; getBlob() resolves aliases through the persisted alias map.
    const aliases = new Map<string, string>();   // alias URL -> canonical URL
    const byHash = new Map<string, string>();    // sha256 (lower) -> canonical URL
    for (const sceneFile of scenes) {
        let scene: SceneData;
        try { scene = await fetchJson<SceneData>(base, sceneFile.url, refresh); }
        catch (error) {
            console.warn(`scene unavailable: ${sceneFile.url} — ${(error as Error).message}`);
            continue;
        }
        for (const [entryKey, entry] of Object.entries(scene.media || {})) {
            const add = (f: UrlRef | undefined, kind: string, extra: Partial<AssetFile> = {}) => {
                if (!f || !f.url) return;
                const hash = f.sha256?.toLowerCase();
                if (hash) {
                    const canonicalUrl = byHash.get(hash);
                    if (canonicalUrl) {
                        // Same bytes as an earlier ref: skip the duplicate download,
                        // but remember this URL so export/preview can resolve it.
                        if (f.url !== canonicalUrl) aliases.set(f.url, canonicalUrl);
                        return;
                    }
                    byHash.set(hash, f.url);
                }
                files.set(f.url, { ...f, kind, status: "missing", sceneId: scene.id, entryKey, ...extra });
            };
            const media = entry as MediaEntry;
            if (media.kind === "image") add(media.file, "image", { width: media.width, height: media.height });
            else if (media.kind === "spine") {
                add(media.skeleton, "spine", { part: "skeleton" });
                add(media.atlas, "spine", { part: "atlas" });
                for (const [pageName, page] of Object.entries(media.pages || {})) add(page, "spine", { part: `page:${pageName}` });
            } else if (media.kind === "audio") {
                for (const [lang, variant] of Object.entries(media.variants || {})) {
                    if (variant?.state === "ready" && variant.file && langs.includes(lang)) add(variant.file, "audio", { lang });
                }
            }
        }
    }
    // Persist alias -> canonical so getBlob() can resolve old scene URLs during
    // export even though only the canonical copy was downloaded.
    await putAliases(aliases);

    // Status: an asset is cached if either its own URL or its canonical URL has a
    // verified record. This also migrates caches downloaded before dedupe.
    const local = new Map((await allBlobs()).map((r) => [r.url, r]));
    const list = [...files.values()].map((f) => {
        const canonical = aliases.get(f.url) ?? f.url;
        const hit = local.get(f.url) || local.get(canonical);
        let status: AssetFile["status"] = "missing";
        if (hit) {
            if (f.bytes !== undefined && hit.bytes !== f.bytes) status = "size-mismatch";
            else if (f.sha256 && hit.sha256 !== f.sha256.toLowerCase()) status = "hash-mismatch";
            else status = "ok";
        }
        return { ...f, status, localBytes: hit?.bytes };
    });
    return { group: name, items: group.items, base, files: list };
}

/** Download one CDN file into IndexedDB after size + SHA verification. */
export async function downloadOne(base: string, file: AssetFile): Promise<void> {
    const url = safeUrl(file.url);
    const res = await fetch(`${base.replace(/\/+$/, "")}/${url}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (file.bytes !== undefined && blob.size !== file.bytes) {
        throw new Error(`byte count ${blob.size} != ${file.bytes}`);
    }
    const meta: Partial<BlobRecord> = { lastUsed: Date.now() };
    if (file.sha256) {
        const hash = await sha256(await blob.arrayBuffer());
        if (hash !== file.sha256.toLowerCase()) throw new Error("SHA-256 mismatch");
        meta.sha256 = hash;
    }
    await putBlob(url, blob, meta);
}

export async function downloadFiles(
    base: string, files: AssetFile[], concurrency: number, onProgress?: (p: DownloadProgress) => void,
): Promise<DownloadResult> {
    let cursor = 0, done = 0, failed = 0;
    const total = files.length;
    async function worker() {
        while (cursor < total) {
            const file = files[cursor++];
            try {
                await downloadOne(base, file);
                done++;
                onProgress?.({ url: file.url, status: "ok", done, failed, total });
            } catch (error) {
                failed++;
                onProgress?.({ url: file.url, status: "error", error: (error as Error).message, done, failed, total });
            }
        }
    }
    await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, total || 1)) }, worker));
    return { done, failed, total };
}

// --------------------------------------------------------------- package ----

export function packageItem(group: SkinGroup | undefined, id: string): PackageInfo {
    if (!group) throw new Error(`Character not found in group: ${id}`);
    const main = group.items.find((i) => i.id === id);
    if (!main) throw new Error(`Character not found in group: ${id}`);
    const loops = group.items.filter((i) => i.id.startsWith(`${id}_loop`));
    return {
        id: main.id, label: main.label, catalogUrl: main.catalogUrl, variant: main.variant,
        loops: loops.map((l) => ({ id: l.id, label: l.label, catalogUrl: l.catalogUrl, variant: l.variant })),
    };
}

interface ChainResult {
    canonical: Map<string, string>;
    staged: Array<{ catalogUrl: string; catalog: CatalogData; sceneUrl: string; scene: SceneData }>;
    missing: Array<{ url: string; reason: string }>;
}

/** Walk the reference chain for one character, mirroring build-single.mjs. */
export async function buildChain(
    base: string, item: PackageInfo, _langs: string[], refresh = false,
): Promise<ChainResult> {
    const urlSha = new Map<string, string>();
    const canonical = new Map<string, string>();
    const staged: ChainResult["staged"] = [];
    const missing: ChainResult["missing"] = [];

    const register = async (url: string | undefined) => {
        if (!url) return;
        if (urlSha.has(url)) return;
        const hit = await getBlob(url);
        if (!hit) { missing.push({ url, reason: "missing" }); return; }
        const hash = hit.sha256 || await sha256(await hit.blob.arrayBuffer());
        urlSha.set(url, hash);
        if (!canonical.has(hash)) canonical.set(hash, url);
    };
    const dedupeFile = async (file: UrlRef | undefined) => {
        if (!file || typeof file.url !== "string") return;
        await register(file.url);
        const target = canonical.get(urlSha.get(file.url) || "");
        if (target && target !== file.url) file.url = target;
    };
    const dedupeMedia = async (media: MediaEntry) => {
        await dedupeFile(media.file);
        await dedupeFile(media.skeleton);
        await dedupeFile(media.atlas);
        for (const page of Object.values(media.pages ?? {})) await dedupeFile(page);
        for (const variant of Object.values(media.variants ?? {})) await dedupeFile(variant?.file);
    };

    const catalogUrls = [item.catalogUrl, ...(item.loops ?? []).map((l) => l.catalogUrl)];
    for (const catalogUrl of catalogUrls) {
        const catalog = await fetchJson<CatalogData>(base, catalogUrl, refresh);
        for (const entry of catalog.items || []) {
            for (const option of entry.options || []) {
                if (!option.sceneUrl) continue;
                const scene = await fetchJson<SceneData>(base, option.sceneUrl, refresh);
                for (const media of Object.values(scene.media || {})) await dedupeMedia(media as MediaEntry);
                if (typeof option.sceneSha256 === "string") option.sceneSha256 = await sha256(FORMAT_JSON(scene));
                staged.push({ catalogUrl, catalog, sceneUrl: option.sceneUrl, scene });
            }
        }
    }
    return { canonical, staged, missing };
}

/** Produce the exact file entries of a Lite single-character bundle, in memory. */
export async function buildExportEntries(
    base: string, index: IndexData, item: PackageInfo, code: CodeLayer, langs: string[],
    refresh = false,
): Promise<{ entries: BundleEntry[]; unique: number; staged: number }> {
    const { canonical, staged, missing } = await buildChain(base, item, langs, refresh);
    if (missing.length) {
        throw new Error(t("app.exportFailMissing", { n: missing.length }));
    }
    // The CDN gives every Loop the same "… - Loop" label. The wallpaper's
    // Layout tab uses these labels as the artwork/action-picker options, so
    // make them distinct in the exported single-character index.
    const exportItem = {
        ...item,
        label: skinName(item.label, item.id),
        loops: (item.loops || []).map((loop, i) => ({
            ...loop,
            label: `${skinName(loop.label, loop.id)} · Loop ${i + 1}`,
        })),
    };
    const entries: BundleEntry[] = [
        { name: "index.html", data: code["index.html"] },
        { name: "assets/app.js", data: code["assets/app.js"] },
        { name: "wallpaper.config.json", data: code["wallpaper.config.json"] },
        { name: "data/cutscene-previews.json", data: FORMAT_JSON({ ...index, defaultId: item.id, items: [exportItem] }) },
    ];
    for (const entry of staged) {
        entries.push({ name: entry.catalogUrl, data: FORMAT_JSON(entry.catalog) });
        entries.push({ name: entry.sceneUrl, data: FORMAT_JSON(entry.scene) });
    }
    for (const url of canonical.values()) {
        const hit = await getBlob(url);
        entries.push({ name: url, data: new Uint8Array(await hit!.blob.arrayBuffer()) });
    }
    return { entries, unique: canonical.size, staged: staged.length };
}
