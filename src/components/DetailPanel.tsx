import { useEffect, useState } from "react";
import type {
    AssetFile, DetailData, PackageStatus,
} from "../types";
import { useT } from "../useT";
import { ThumbImg } from "./ThumbImg";

interface Props {
    data: DetailData | null;
    thumb?: string;
    thumbFallback?: string;
    files: AssetFile[];
    loading: boolean;
    currentGroup: string | null;
    packageStatus: PackageStatus | null;
    downloading: boolean;
    packBusy: boolean;
    log: string;
    logVisible: boolean;
    error: string | null;
    cacheUsed: number;
    cacheLimit: number;
    onClearCache: () => void;
    onDownloadAll: () => void;
    onPreview: (id: string) => void;
    onExport: (id: string) => void;
    onDeploy: (id: string) => void;
}

const EyeIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const DownloadIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 18h16" />
    </svg>
);

const ChevronIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
    </svg>
);

const ImageSearchIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
    </svg>
);

const HelpIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.6 9a2.5 2.5 0 0 1 4.8.9c0 1.8-2.4 2.1-2.4 3.6" />
        <path d="M12 17h.01" />
    </svg>
);

const CloseIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
    </svg>
);

const HELP_STEPS = [1, 2, 3, 4, 5, 6] as const;

/** Render help copy with [[highlighted]] spans (paths and filenames to pay attention to). */
function HelpBody({ text }: { text: string }) {
    const parts = text.split(/\[\[|\]\]/);
    return (
        <>
            {parts.map((part, i) =>
                i % 2 === 1
                    ? <mark key={i} className="help-highlight">{part}</mark>
                    : part,
            )}
        </>
    );
}

const SKELETON_ROWS = [72, 58, 86, 64, 78, 52, 80, 60];

/** Placeholder table shown while a skin's asset list is being expanded. */
function SkeletonTable() {
    return (
        <div className="skeleton-table" aria-hidden="true">
            <div className="skeleton-row skeleton-head">
                <span className="skeleton-bar" style={{ width: "45%" }} />
                <span className="skeleton-bar" style={{ width: "55%" }} />
                <span className="skeleton-bar" style={{ width: "65%" }} />
                <span className="skeleton-bar" style={{ width: "45%" }} />
            </div>
            {SKELETON_ROWS.map((width, i) => (
                <div className="skeleton-row" key={i}>
                    <span className="skeleton-bar" style={{ width: `${width}%` }} />
                    <span className="skeleton-bar" style={{ width: "55%" }} />
                    <span className="skeleton-bar" style={{ width: `${70 + (i % 3) * 8}%` }} />
                    <span className="skeleton-bar" style={{ width: "45%" }} />
                </div>
            ))}
        </div>
    );
}

export function fmtBytes(n: number | undefined | null): string {
    if (n === undefined || n === null) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
    return `${(n / 1073741824).toFixed(2)} GB`;
}

export function DetailPanel(props: Props) {
    const {
        data, thumb, thumbFallback, files, loading, currentGroup, packageStatus,
        downloading, packBusy, log, logVisible, error, onDownloadAll,
        onPreview, onExport, onDeploy, cacheUsed, cacheLimit, onClearCache,
    } = props;
    const t = useT();
    const [cacheOpen, setCacheOpen] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);

    useEffect(() => {
        if (!helpOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setHelpOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [helpOpen]);

    if (!data) {
        const message = error
            || (loading ? t("app.expandingGroup", { group: currentGroup ?? "" }) : t("app.selectSkin"));
        return (
            <section id="detail">
                <div id="detail-head" className="detail-head">
                    {loading && !error
                        ? <div className="detail-loading-head" role="status" aria-live="polite">
                            <span className="spinner spinner-lg" aria-hidden="true" />
                            <span>{message}</span>
                        </div>
                        : <div className="empty">{message}</div>}
                </div>
                <div id="file-area" className="file-area">
                    {loading && !error && <SkeletonTable />}
                </div>
            </section>
        );
    }

    const ok = files.filter((f) => f.status === "ok").length;
    const missing = files.filter((f) => f.status === "missing").length;
    const mismatch = files.filter((f) => f.status.includes("mismatch")).length;
    const pending = files.filter((f) => f.status !== "ok");
    let total = 0, cached = 0;
    for (const f of files) {
        const bytes = f.bytes ?? f.localBytes ?? 0;
        total += bytes;
        if (f.status === "ok") cached += bytes;
    }
    const pct = total ? Math.min(100, Math.round(cached / total * 100)) : 0;
    const cachePct = Math.min(100, Math.round(cacheUsed / cacheLimit * 100));

    return (
        <section id="detail">
            <div id="detail-head" className="detail-head">
                <div className="detail-head-top">
                    <div className="detail-title">
                        <div className="detail-title-row">
                            <ThumbImg className="detail-thumb" src={thumb} fallback={thumbFallback} />
                            <h2>{data.group}</h2>
                            <button
                                type="button"
                                className="image-search"
                                title={t("app.imageSearch", { name: data.group })}
                                aria-label={t("app.imageSearch", { name: data.group })}
                                onClick={() => window.open(
                                    `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(data.group)}`,
                                    "_blank", "noopener,noreferrer",
                                )}
                            ><ImageSearchIcon /><span>Google Image</span></button>
                        </div>
                        <div className="variant-list">
                            {data.items.map((i) => i.label || i.id).join(" · ")}
                        </div>
                    </div>
                </div>
                <div className="detail-actions">
                    <span className="stat ok">{t("app.cached", { n: ok })}</span>
                    <span className="stat missing">{t("app.missing", { n: missing })}</span>
                    <span className="stat mismatch">{t("app.mismatch", { n: mismatch })}</span>
                    <button
                        type="button"
                        className={`cache-toggle ${cacheOpen ? "open" : ""} ${cachePct >= 80 ? "hot" : ""}`}
                        title={t("app.cacheHint", { limit: fmtBytes(cacheLimit) })}
                        aria-label={t("app.cacheToggleTitle")}
                        aria-expanded={cacheOpen}
                        onClick={() => { setCacheOpen((v) => !v); setConfirmClear(false); }}
                    ><ChevronIcon /></button>
                    {cacheOpen && (
                        <span className="cache-popover">
                            <span className="cache-usage">
                                {t("app.cacheUsage", { used: fmtBytes(cacheUsed), limit: fmtBytes(cacheLimit) })}
                            </span>
                            <button
                                type="button"
                                className={confirmClear ? "cache-clear confirm" : "cache-clear"}
                                title={t("app.cacheClearHint")}
                                onClick={() => {
                                    if (confirmClear) {
                                        onClearCache();
                                        setConfirmClear(false);
                                        setCacheOpen(false);
                                    } else {
                                        setConfirmClear(true);
                                    }
                                }}
                            >{confirmClear ? t("app.cacheClearConfirm") : t("app.cacheClear")}</button>
                            {confirmClear && (
                                <button
                                    type="button"
                                    className="cache-cancel"
                                    onClick={() => setConfirmClear(false)}
                                >{t("app.cacheCancel")}</button>
                            )}
                        </span>
                    )}
                    <button
                        type="button"
                        className="help-button"
                        title={t("app.weImportHelp")}
                        aria-label={t("app.weImportHelp")}
                        onClick={() => setHelpOpen(true)}
                    ><HelpIcon />{t("app.weImportHelp")}</button>
                </div>
                <div className="pack-bar">
                    <div className="pack-head">
                        <div className="pack-head-left">
                            <button
                                id="download-all"
                                className="primary"
                                disabled={downloading || pending.length === 0}
                                onClick={onDownloadAll}
                            >
                                {downloading ? t("app.downloading") : t("app.downloadAll", { n: pending.length })}
                            </button>
                            <div className="progress-inline" title={t("app.totalSizeHint")}>
                                <div className="progress-track">
                                    <div id="progress-fill" className="progress-fill" style={{ width: `${pct}%` }} />
                                </div>
                                <small id="cached-bytes">
                                    {fmtBytes(cached)} / {fmtBytes(total)} · {pct}%
                                </small>
                            </div>
                        </div>
                        <div className="pack-head-right">
                            <span className="pack-title">{t("app.singleExport")}</span>
                            <span id="pack-buttons" className="pack-buttons">
                            {(packageStatus?.results || []).map((r) => (
                                <span
                                    key={r.id}
                                    className="pack-actions"
                                    title={t("app.exportTitle", { id: r.id })}
                                >
                                    <button
                                        className="preview"
                                        disabled={!r.ready || packBusy}
                                        title={t("app.previewTitle")}
                                        onClick={() => onPreview(r.id)}
                                    ><EyeIcon />{t("app.preview")}</button>
                                    <button
                                        className="export"
                                        disabled={!r.ready || packBusy}
                                        title={t("app.exportZipTitle")}
                                        onClick={() => onExport(r.id)}
                                    ><DownloadIcon />{t("app.exportZip")}</button>
                                    <button
                                        className="deploy"
                                        disabled={!r.ready || packBusy}
                                        title={t("app.deployWeTitle")}
                                        onClick={() => onDeploy(r.id)}
                                    >{t("app.deployWe")}</button>
                                </span>
                            ))}
                            </span>
                        </div>
                    </div>
                </div>
                <pre
                    id="pack-log"
                    className={`pack-log ${logVisible ? "" : "hidden"}`}
                >{log}</pre>
            </div>
            {helpOpen && (
                <div
                    className="modal-backdrop"
                    role="presentation"
                    onMouseDown={(e) => { if (e.target === e.currentTarget) setHelpOpen(false); }}
                    onClick={(e) => { if (e.target === e.currentTarget) setHelpOpen(false); }}
                >
                    <div
                        className="help-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label={t("app.helpTitle")}
                    >
                        <div className="help-modal-head">
                            <h3>{t("app.helpTitle")}</h3>
                            <button
                                type="button"
                                className="help-modal-close"
                                aria-label={t("app.helpClose")}
                                onClick={() => setHelpOpen(false)}
                            ><CloseIcon /></button>
                        </div>
                        <p className="help-modal-lead">{t("app.helpLead")}</p>
                        <p className="help-modal-note">{t("app.helpNote")}</p>
                        <ol className="help-steps">
                            {HELP_STEPS.map((n) => (
                                <li key={n}>
                                    <span className="help-step-num">{n}</span>
                                    <div className="help-step-text">
                                        <strong>{t(`app.helpStep${n}Title`)}</strong>
                                        <p><HelpBody text={t(`app.helpStep${n}Body`)} /></p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <div className="help-modal-foot">
                            <button
                                type="button"
                                className="primary"
                                onClick={() => setHelpOpen(false)}
                            >{t("app.helpClose")}</button>
                        </div>
                    </div>
                </div>
            )}
            <div id="file-area" className="file-area">
                {files.length ? (
                    <table>
                        <thead>
                            <tr>
                                <th>{t("app.colFile")}</th>
                                <th>{t("app.colType")}</th>
                                <th>{t("app.colSize")}</th>
                                <th>{t("app.colStatus")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {files.map((f) => {
                                const kind = f.lang
                                    ? `${f.kind}/${f.lang}`
                                    : f.part
                                        ? `${f.kind}/${String(f.part).split(":")[0]}`
                                        : f.kind;
                                return (
                                    <tr key={f.url} className={f.status === "ok" ? "done" : ""}>
                                        <td className="path" title={f.url}>{String(f.url).split("/").pop()}</td>
                                        <td className="kind"><span className="badge">{kind}</span></td>
                                        <td>{fmtBytes(f.bytes ?? f.localBytes)}</td>
                                        <td><span className={`badge ${f.status}`}>{f.status}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                ) : (
                    <div className="empty">{t("app.noFiles")}</div>
                )}
            </div>
        </section>
    );
}
