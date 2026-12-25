import type { SkinGroup } from "../types";
import { useT } from "../useT";

interface Props {
    skins: SkinGroup[];
    currentGroup: string | null;
    search: string;
    onSearch: (value: string) => void;
    loading: boolean;
    detailLoading: boolean;
    error: string | null;
    onSelect: (group: string) => void;
}

export function SkinList({
    skins, currentGroup, search, onSearch,
    loading, detailLoading, error, onSelect,
}: Props) {
    const t = useT();
    const q = search.toLowerCase().trim();
    const list = skins.filter((s) => !q || s.group.toLowerCase().includes(q)
        || s.items.some((i) => String(i.id).toLowerCase().includes(q)));

    let body;
    if (loading) {
        body = <div className="loading"><span className="spinner" aria-hidden="true" />{t("app.loading")}</div>;
    } else if (error) {
        body = <div className="empty" role="alert">{error}</div>;
    } else if (!list.length) {
        body = <div className="empty">{t("app.noMatch")}</div>;
    } else {
        body = list.map((s) => (
            <div
                key={s.group}
                className={`skin-card ${s.group === currentGroup ? "active" : ""}`}
                data-group={s.group}
                tabIndex={0}
                role="button"
                onClick={() => onSelect(s.group)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(s.group);
                    }
                }}
            >
                {s.thumb && (
                    <img
                        className="skin-thumb"
                        src={s.thumb}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                            const img = e.currentTarget;
                            if (s.thumbFallback && img.src !== s.thumbFallback) {
                                img.src = s.thumbFallback;
                            } else {
                                img.style.display = "none";
                            }
                        }}
                    />
                )}
                <span className="skin-name" title={s.group}>{s.group}</span>
                <span className="skin-count">
                    {detailLoading && s.group === currentGroup
                        ? <span className="spinner spinner-sm" role="status" aria-label={t("app.loading")} />
                        : s.items.length}
                </span>
            </div>
        ));
    }

    return (
        <aside>
            <div className="aside-head">
                <input
                    id="search"
                    type="search"
                    placeholder={t("app.search")}
                    value={search}
                    onChange={(e) => onSearch(e.target.value)}
                />
            </div>
            <div id="skin-list" className="skin-list">{body}</div>
        </aside>
    );
}
