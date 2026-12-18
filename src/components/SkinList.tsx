import type { SkinGroup } from "../types";
import { useT } from "../useT";

interface Props {
    skins: SkinGroup[];
    currentGroup: string | null;
    search: string;
    onSearch: (value: string) => void;
    filterMissing: boolean;
    onToggleFilter: () => void;
    loading: boolean;
    error: string | null;
    onSelect: (group: string) => void;
}

export function SkinList({
    skins, currentGroup, search, onSearch, filterMissing, onToggleFilter,
    loading, error, onSelect,
}: Props) {
    const t = useT();
    const q = search.toLowerCase().trim();
    let list = skins.filter((s) => !q || s.group.toLowerCase().includes(q)
        || s.items.some((i) => String(i.id).toLowerCase().includes(q)));
    if (filterMissing) list = list.filter((s) => s.quick === "missing" || s.quick === "mismatch");

    let body;
    if (loading) {
        body = <div className="loading">{t("app.loading")}</div>;
    } else if (error) {
        body = <div className="empty">{error}</div>;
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
                <span className="skin-name" title={s.group}>{s.group}</span>
                <span className="skin-count">{s.items.length}</span>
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
                <button
                    id="filter-missing"
                    className={filterMissing ? "primary" : ""}
                    title={t("app.onlyMissingTitle")}
                    onClick={onToggleFilter}
                >
                    {t("app.onlyMissing")}
                </button>
            </div>
            <div id="skin-list" className="skin-list">{body}</div>
        </aside>
    );
}
