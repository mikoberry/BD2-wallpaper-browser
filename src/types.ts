/** Shared types for the browser-only BD2 asset browser. */

export interface Config {
    base: string;
    concurrency: number;
    langs: string[];
}

export interface SkinItem {
    id: string;
    label: string;
    variant?: string;
    catalogUrl: string;
}

export type QuickStatus = "ok" | "missing" | "mismatch" | "none";

export interface SkinGroup {
    group: string;
    items: SkinItem[];
    quick?: QuickStatus;
    indexed?: boolean;
    /** Online costume thumbnail URL (6-digit ID -> CDN / wiki image). */
    thumb?: string;
    /** Secondary source used when the primary CDN returns an error. */
    thumbFallback?: string;
}

export type FileStatus = "ok" | "missing" | "error" | "size-mismatch" | "hash-mismatch";

export interface AssetFile {
    url: string;
    kind: string;
    sha256?: string;
    bytes?: number;
    localBytes?: number;
    status: FileStatus;
    catalogId?: string;
    sceneId?: string;
    sceneSha?: string;
    entryKey?: string;
    width?: number;
    height?: number;
    /** e.g. "skeleton" / "atlas" / "page:<name>" for spine files. */
    part?: string;
    /** Voice language for audio files. */
    lang?: string;
}

export interface DetailData {
    group: string;
    items: SkinItem[];
    base: string;
    files: AssetFile[];
}

export interface PackageInfo {
    id: string;
    label: string;
    catalogUrl: string;
    variant?: string;
    loops: SkinItem[];
}

export interface PackageResult {
    id: string;
    ready: boolean;
    missingCount: number;
}

export interface PackageStatus {
    group: string;
    results: PackageResult[];
}

/** File in a generated single-character bundle (code layer + media). */
export interface BundleEntry {
    name: string;
    data: Uint8Array | string;
}

export interface IndexData {
    revision?: string;
    defaultId?: string;
    items: SkinItem[];
    [key: string]: unknown;
}

export interface UrlRef {
    url: string;
    bytes?: number;
    sha256?: string;
}

export interface MediaEntry {
    kind: "image" | "spine" | "audio" | string;
    file?: UrlRef;
    skeleton?: UrlRef;
    atlas?: UrlRef;
    pages?: Record<string, UrlRef>;
    variants?: Record<string, { state?: string; file?: UrlRef }>;
    width?: number;
    height?: number;
}

export interface SceneData {
    id?: string;
    media?: Record<string, MediaEntry>;
    [key: string]: unknown;
}

export interface CatalogOption {
    sceneUrl?: string;
    sceneSha256?: string;
}

export interface CatalogItem {
    id: string;
    options?: CatalogOption[];
}

export interface CatalogData {
    items?: CatalogItem[];
    [key: string]: unknown;
}

/** Classic-script code layer embedded by scripts/gen-standalone.mjs. */
export interface CodeLayer {
    "index.html": string;
    "assets/app.js": string;
    "wallpaper.config.json": string;
    [key: string]: string;
}

export interface DownloadProgress {
    url: string;
    status: "ok" | "error";
    error?: string;
    done: number;
    failed: number;
    total: number;
}

export interface DownloadResult {
    done: number;
    failed: number;
    total: number;
}
