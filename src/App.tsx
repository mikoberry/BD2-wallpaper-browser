import { useCallback, useEffect, useRef, useState } from "react";
import * as C from "./core";
import * as ZIP from "./zip";
import * as WE from "./wePublish";
import * as PV from "./preview";
import { codeLayer } from "./codeLayer";
import { t } from "./i18n";
import { getLocale, subscribeLocale } from "./i18n";
import { useSyncExternalStore } from "react";
import { Header } from "./components/Header";
import { SkinList } from "./components/SkinList";
import { DetailPanel, fmtBytes } from "./components/DetailPanel";
import { Tutorial } from "./components/Tutorial";
import type {
    AssetFile, Config, DetailData, DownloadProgress, PackageInfo,
    PackageStatus, SkinGroup,
} from "./types";

const CACHE_LIMIT_BYTES = 300 * 1024 * 1024;
const TUTORIAL_SEEN_KEY = "bd2-asset-browser.tutorial-seen";

function triggerDownload(bytes: Uint8Array, name: string): void {
    const blob = new Blob([bytes as BlobPart], { type: "application/zip" });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
}

function packRoots(data: DetailData): string[] {
    const ids = data.items
        .filter((i) => i.variant === "cutscene" || !i.id.includes("_loop"))
        .map((i) => i.id);
    return [...new Set(ids)];
}

export default function App() {
    const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);

    const [config] = useState<Config>(() => C.loadConfig());
    const [meta, setMeta] = useState("");
    const [skins, setSkins] = useState<SkinGroup[]>([]);
    const [currentGroup, setCurrentGroup] = useState<string | null>(null);
    const [files, setFiles] = useState<AssetFile[]>([]);
    const [detailData, setDetailData] = useState<DetailData | null>(null);
    const [search, setSearch] = useState("");
    const [packageStatus, setPackageStatus] = useState<PackageStatus | null>(null);
    const [listLoading, setListLoading] = useState(false);
    const [listError, setListError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [packBusy, setPackBusy] = useState(false);
    const [log, setLog] = useState("");
    const [logVisible, setLogVisible] = useState(false);
    const [cacheUsed, setCacheUsed] = useState(0);
    // Show the guided walkthrough once on first visit, after the list and the
    // first skin's details finish loading; the header button replays it anytime.
    const [tutorialPending, setTutorialPending] = useState(() => {
        try { return localStorage.getItem(TUTORIAL_SEEN_KEY) !== "1"; }
        catch { return true; }
    });
    const [tutorialOpen, setTutorialOpen] = useState(false);
    const tutorialPendingRef = useRef(tutorialPending);
    tutorialPendingRef.current = tutorialPending;
    const closeTutorial = useCallback(() => {
        setTutorialOpen(false);
        setTutorialPending(false);
        try { localStorage.setItem(TUTORIAL_SEEN_KEY, "1"); } catch { /* ignore */ }
    }, []);
    // Overlay look chosen in a preview tab's debug dock. Kept in memory so the
    // next export/deploy can bake it in; preview tabs post it back on change.
    const [previewOverlay, setPreviewOverlay] = useState<Record<string, unknown> | null>(null);
    const previewOverlayRef = useRef<Record<string, unknown> | null>(null);
    previewOverlayRef.current = previewOverlay;
    // Voice + animation version chosen in a preview tab, baked into exports.
    const [previewComposition, setPreviewComposition] = useState<Record<string, unknown> | null>(null);
    const previewCompositionRef = useRef<Record<string, unknown> | null>(null);
    previewCompositionRef.current = previewComposition;

    // The download token/lock guards against double-start and stale callbacks;
    // a ref keeps them synchronous across React renders.
    const downloadingRef = useRef(false);
    const packBusyRef = useRef(false);
    const selectToken = useRef(0);
    const skinsRef = useRef<SkinGroup[]>(skins);
    skinsRef.current = skins;
    // The preview tab posts on every preset click; log the "captured" line
    // only once per operation so the log doesn't fill with duplicates.
    const overlayNoticeRef = useRef(false);

    const appendLog = useCallback((line: string) => {
        setLogVisible(true);
        setLog((prev) => `${prev}${line}\n`);
    }, []);

    useEffect(() => {
        const el = document.getElementById("pack-log");
        if (el) el.scrollTop = el.scrollHeight;
    }, [log]);

    const replaceLog = useCallback((line: string) => {
        overlayNoticeRef.current = false;
        setLogVisible(true);
        setLog(`${line}\n`);
    }, []);

    const refreshCacheUsed = useCallback(async () => {
        try {
            const stats = await C.cacheStats();
            setCacheUsed(stats.bytes);
        } catch {
            // IndexedDB can be unavailable in private modes; usage just stays hidden.
        }
    }, []);

    useEffect(() => { void refreshCacheUsed(); }, [refreshCacheUsed]);

    // A preview tab (blob page) cannot share localStorage with us, so it posts
    // the chosen overlay back. Accept only the expected shape from a child window.
    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            const data = event.data as { type?: string; overlay?: unknown; language?: unknown; actionVersion?: unknown } | null;
            if (!data) return;
            if (data.type === "bd2:preview-overlay") {
                if (!data.overlay || typeof data.overlay !== "object" || Array.isArray(data.overlay)) return;
                setPreviewOverlay(data.overlay as Record<string, unknown>);
                if (!overlayNoticeRef.current) {
                    overlayNoticeRef.current = true;
                    appendLog(t("app.previewOverlayCaptured"));
                }
                return;
            }
            if (data.type === "bd2:preview-composition") {
                const patch: Record<string, unknown> = {};
                if (typeof data.language === "string") patch.language = data.language;
                if (typeof data.actionVersion === "string") patch.actionVersion = data.actionVersion;
                if (!Object.keys(patch).length) return;
                setPreviewComposition(patch);
                if (!overlayNoticeRef.current) {
                    overlayNoticeRef.current = true;
                    appendLog(t("app.previewOverlayCaptured"));
                }
            }
        };
        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [appendLog]);

    // Apply both preview-time choices (look + voice/animation version) to a
    // bundle's wallpaper.config.json before zipping/publishing. They become the
    // shipped defaults; the user's own runtime settings live in localStorage
    // and are merged over these by the wallpaper, so nothing gets overwritten.
    const bakePreview = useCallback((entries: Awaited<ReturnType<typeof C.buildExportEntries>>["entries"], id: string) => {
        // id tags the bundle with its skin so localStorage keys are namespaced
        // per skin; two exported skins sharing an origin won't cross-read.
        return PV.bakeConfig(entries, previewOverlayRef.current, previewCompositionRef.current, id);
    }, []);

    const pruneCacheIfNeeded = useCallback(async (keepUrls: string[]) => {
        if (downloadingRef.current || packBusyRef.current) return;
        try {
            const result = await C.pruneCache({ limitBytes: CACHE_LIMIT_BYTES, keepUrls });
            if (result.removed > 0) {
                appendLog(t("app.cachePruned", {
                    used: fmtBytes(result.afterBytes),
                    limit: fmtBytes(CACHE_LIMIT_BYTES),
                    removed: fmtBytes(result.removedBytes),
                }));
            }
            setCacheUsed(result.afterBytes);
        } catch (error) {
            appendLog(t("app.failed", { msg: (error as Error).message }));
        }
    }, [appendLog]);

    // ---------------------------------------------------------------- detail ----
    const loadPackageStatus = useCallback(async (data: DetailData, cfg: Config = config) => {
        const roots = packRoots(data);
        if (!roots.length) { setPackageStatus(null); return; }
        const skin = skinsRef.current.find((s) => s.group === data.group);
        const results = await Promise.all(roots.map(async (id) => {
            try {
                const item = C.packageItem(skin, id);
                const chain = await C.buildChain(cfg.base, item, cfg.langs, false);
                return { id, ready: chain.missing.length === 0, missingCount: chain.missing.length };
            } catch {
                return { id, ready: false, missingCount: -1 };
            }
        }));
        setPackageStatus({ group: data.group, results });
    }, [config]);

    const clearAllCache = useCallback(async () => {
        if (downloadingRef.current || packBusyRef.current) return;
        const token = selectToken.current;
        try {
            const result = await C.clearCache();
            appendLog(t("app.cacheCleared", {
                n: result.removed,
                removed: fmtBytes(result.removedBytes),
            }));
            setCacheUsed(result.afterBytes);
            if (currentGroup) {
                const data = await C.expandGroup(config.base, currentGroup, config.langs, false);
                if (token !== selectToken.current) return;
                setFiles(data.files);
                setDetailData(data);
                setSkins((prev) => prev.map((s) => (s.group === currentGroup
                    ? {
                        ...s,
                        quick: data.files.some((f) => f.status === "missing") ? "missing"
                            : data.files.some((f) => f.status.includes("mismatch")) ? "mismatch" : "ok",
                    }
                    : s)));
                await loadPackageStatus(data);
            }
        } catch (error) {
            appendLog(t("app.failed", { msg: (error as Error).message }));
        }
    }, [config, currentGroup, appendLog, loadPackageStatus]);

    const selectGroup = useCallback(async (group: string, refresh = false): Promise<boolean> => {
        // Bump before any await so rapid clicks can't let an older request
        // overwrite the newest selection.
        const token = ++selectToken.current;
        setCurrentGroup(group);
        setDetailError(null);
        setDetailData(null);
        setFiles([]);
        setPackageStatus(null);
        setLog("");
        setLogVisible(false);
        setDetailLoading(true);
        try {
            const data = await C.expandGroup(config.base, group, config.langs, refresh);
            if (token !== selectToken.current) return false;
            setFiles(data.files);
            setDetailData(data);
            setDetailLoading(false);
            setSkins((prev) => prev.map((s) => (s.group === group
                ? {
                    ...s,
                    quick: data.files.some((f) => f.status === "missing") ? "missing"
                        : data.files.some((f) => f.status.includes("mismatch")) ? "mismatch" : "ok",
                }
                : s)));
            await loadPackageStatus(data);
            if (token !== selectToken.current) return false;
            await pruneCacheIfNeeded(data.files.map((f) => f.url));
            return true;
        } catch (error) {
            if (token !== selectToken.current) return false;
            setDetailLoading(false);
            setDetailError((error as Error).message);
            return false;
        }
    }, [config, loadPackageStatus, pruneCacheIfNeeded]);

    // ---------------------------------------------------------------- skins ----
    const loadSkins = useCallback(async (refresh = false, cfg: Config = config) => {
        setListLoading(true);
        setListError(null);
        try {
            const index = await C.getIndex(cfg.base, refresh);
            const standing = await C.getStandingNames(cfg.base, refresh);
            const groups = C.groupSkins(index, standing).map((g) => ({ ...g, indexed: true }));
            setSkins(groups);
            setMeta(t("app.meta", {
                rev: index.revision ?? "?",
                total: (index.items || []).length,
                skins: groups.length,
            }));
            // Auto-select the first skin so the detail panel is populated on load.
            // The first-visit tutorial waits until that selection completes.
            if (groups.length) {
                void selectGroup(groups[0].group).then((ok) => {
                    if (ok && tutorialPendingRef.current) setTutorialOpen(true);
                });
            }
        } catch (error) {
            setListError(t("app.listLoadFailed", { msg: (error as Error).message }));
        } finally {
            setListLoading(false);
        }
    }, [config, selectGroup]);

    useEffect(() => {
        void loadSkins();
        // Only run once on mount; manual refresh goes through the buttons.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // -------------------------------------------------------------- download ----
    const downloadAll = useCallback(async () => {
        if (downloadingRef.current) return;
        const picks = files.filter((f) => f.status !== "ok");
        if (!picks.length) return;
        downloadingRef.current = true;
        setDownloading(true);
        try {
            await C.downloadFiles(config.base, picks, config.concurrency, (p: DownloadProgress) => {
                setFiles((prev) => prev.map((f) => (f.url === p.url
                    ? { ...f, status: p.status === "ok" ? "ok" : "error" }
                    : f)));
            });
            setSkins((prev) => prev.map((s) => (s.group === currentGroup
                ? {
                    ...s,
                    quick: files.some((f) => f.status === "missing" || f.status === "error") ? "missing"
                        : files.some((f) => f.status.includes("mismatch")) ? "mismatch" : "ok",
                }
                : s)));
            const skin = skinsRef.current.find((s) => s.group === currentGroup);
            await loadPackageStatus(
                { group: currentGroup ?? "", items: skin?.items || [], base: config.base, files },
                config,
            );
            await pruneCacheIfNeeded(files.map((f) => f.url));
        } catch (error) {
            appendLog(t("app.failed", { msg: (error as Error).message }));
        } finally {
            downloadingRef.current = false;
            setDownloading(false);
        }
    }, [files, config, currentGroup, loadPackageStatus, pruneCacheIfNeeded, appendLog]);

    // --------------------------------------------------------------- package ----
    const buildBundle = useCallback(async (id: string) => {
        const index = await C.getIndex(config.base);
        const skin = skinsRef.current.find((s) => s.group === currentGroup);
        const item = C.packageItem(skin, id);
        return C.buildExportEntries(config.base, index, item, codeLayer, config.langs, false);
    }, [config, currentGroup]);

    const runExport = useCallback(async (id: string) => {
        packBusyRef.current = true;
        setPackBusy(true);
        replaceLog(t("app.exportStartBrowser", { id }));
        try {
            const { entries, unique } = await buildBundle(id);
            appendLog(t("app.exportDedup", { n: unique, entries: entries.length }));
            const baked = bakePreview(entries, id);
            if (baked !== entries) appendLog(t("app.overlayBaked"));
            const zip = ZIP.makeZip(baked);
            triggerDownload(zip, `${id}-web.zip`);
            appendLog(`\n${t("app.exportDoneBrowser", {
                name: `${id}-web.zip`, mb: (zip.length / 1048576).toFixed(1),
            })}`);
        } catch (error) {
            appendLog(`\n${t("app.exportFailMsg", { msg: (error as Error).message })}`);
        } finally {
            packBusyRef.current = false;
            setPackBusy(false);
        }
    }, [buildBundle, appendLog, replaceLog, bakePreview]);

    const runPreview = useCallback(async (id: string) => {
        replaceLog(t("app.previewStart", { id }));
        try {
            const { entries } = await buildBundle(id);
            const url = PV.open(id, entries, codeLayer, true,
                previewOverlayRef.current, previewCompositionRef.current);
            const win = window.open(url, "_blank");
            if (!win) appendLog(t("app.previewBlocked"));
        } catch (error) {
            appendLog(t("app.previewFail", { msg: (error as Error).message }));
        }
    }, [buildBundle, appendLog, replaceLog]);

    const exportWeZip = useCallback((id: string, entries: Awaited<ReturnType<typeof C.buildExportEntries>>["entries"], title: string) => {
        const baked = bakePreview(entries, id);
        if (baked !== entries) appendLog(t("app.overlayBaked"));
        const zip = ZIP.makeZip(WE.zipEntries(baked, title, id));
        const name = `${id}-lite-we.zip`;
        triggerDownload(zip, name);
        appendLog(`\n${t("app.deployZipDone", { name, mb: (zip.length / 1048576).toFixed(1) })}`);
    }, [appendLog, bakePreview]);

    const runDeploy = useCallback(async (id: string) => {
        packBusyRef.current = true;
        setPackBusy(true);
        replaceLog(t("app.deployStart", { id }));
        let bundle: Awaited<ReturnType<typeof C.buildExportEntries>> | null = null;
        let title = "";
        try {
            const index = await C.getIndex(config.base);
            const skin = skinsRef.current.find((s) => s.group === currentGroup);
            const item: PackageInfo = C.packageItem(skin, id);
            bundle = await C.buildExportEntries(config.base, index, item, codeLayer, config.langs, false);
            // currentGroup is already the corrected character name (from standing data).
            const label = currentGroup || C.skinName(item.label) || id;
            title = `BrownDust 2 - ${label} (${id.replace(/^CutScene/, "")})`;

            if (!WE.supported()) {
                appendLog(t("app.weUnsupported"));
                exportWeZip(id, bundle.entries, title);
                return;
            }

            const bakedEntries = bakePreview(bundle.entries, id);
            if (bakedEntries !== bundle.entries) appendLog(t("app.overlayBaked"));
            const result = await WE.publish({
                id, title, entries: bakedEntries,
                onLog: (line) => appendLog(line),
            });
            appendLog(`\n${t("app.deployDone", {
                root: result.rootName, dir: result.dirName,
                n: result.written, mb: (result.bytes / 1048576).toFixed(1),
            })}`);
            if (!result.preview) appendLog(t("app.deployPreviewHint"));
        } catch (error) {
            if ((error as Error)?.name === "AbortError") {
                appendLog(`\n${t("app.deployCancel")}`);
            } else {
                appendLog(`\n${t("app.deployFailMsg", { msg: (error as Error).message })}`);
                if (bundle) {
                    appendLog(t("app.weUnsupported"));
                    exportWeZip(id, bundle.entries, title);
                }
            }
        } finally {
            packBusyRef.current = false;
            setPackBusy(false);
        }
    }, [config, currentGroup, appendLog, replaceLog, exportWeZip, bakePreview]);

    const currentSkin = skins.find((s) => s.group === currentGroup);

    return (
        <>
            <Header locale={locale} meta={meta} onStartTutorial={() => setTutorialOpen(true)} />
            <main>
                <SkinList
                    skins={skins}
                    currentGroup={currentGroup}
                    search={search}
                    onSearch={setSearch}
                    loading={listLoading}
                    detailLoading={detailLoading}
                    error={listError}
                    onSelect={(g) => void selectGroup(g)}
                />
                <DetailPanel
                    data={detailData}
                    thumb={currentSkin?.thumb}
                    thumbFallback={currentSkin?.thumbFallback}
                    files={files}
                    loading={detailLoading}
                    currentGroup={currentGroup}
                    packageStatus={packageStatus}
                    downloading={downloading}
                    packBusy={packBusy}
                    log={log}
                    logVisible={logVisible}
                    error={detailError}
                    cacheUsed={cacheUsed}
                    cacheLimit={CACHE_LIMIT_BYTES}
                    onClearCache={() => void clearAllCache()}
                    onDownloadAll={() => void downloadAll()}
                    onPreview={(id) => void runPreview(id)}
                    onExport={(id) => void runExport(id)}
                    onDeploy={(id) => void runDeploy(id)}
                />
            </main>
            {tutorialOpen && <Tutorial onClose={closeTutorial} />}
        </>
    );
}
