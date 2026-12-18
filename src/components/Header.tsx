import { useEffect, useState } from "react";
import { LOCALES, type Locale, setLocale } from "../i18n";
import { useT } from "../useT";
import type { Config } from "../types";

interface Props {
    config: Config;
    onSaveConfig: (config: Config) => void;
    onRefreshIndex: () => void;
    meta: string;
    locale: Locale;
}

const VOICE_LANGS = ["default", "JP", "JP_R18", "KR"];

export function Header({ config, onSaveConfig, onRefreshIndex, meta, locale }: Props) {
    const t = useT();
    const [draft, setDraft] = useState<Config>(config);
    const [open, setOpen] = useState(false);

    // Keep the form in sync when config changes externally (e.g. defaults loaded).
    useEffect(() => setDraft(config), [config]);

    const toggleLang = (lang: string, checked: boolean) => {
        setDraft((prev) => ({
            ...prev,
            langs: checked
                ? [...prev.langs, lang]
                : prev.langs.filter((l) => l !== lang),
        }));
    };

    const save = () => {
        onSaveConfig({
            base: draft.base.trim() || config.base,
            concurrency: Math.max(1, Math.min(16, Number(draft.concurrency) || 6)),
            langs: draft.langs,
        });
        setOpen(false);
    };

    return (
        <header>
            <div className="brand">
                <h1 data-i18n="app.title">{t("app.title")}</h1>
                <span id="meta" className="muted">{meta}</span>
            </div>
            <div className="locale-picker">
                <label htmlFor="lang-picker">{t("app.language")}</label>
                <select
                    id="lang-picker"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as Locale)}
                >
                    {LOCALES.map((l) => (
                        <option key={l.code} value={l.code}>{l.native}</option>
                    ))}
                </select>
            </div>
            <details id="config-panel" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
                <summary>{t("app.config")}</summary>
                <div className="config-grid">
                    <label>
                        <span>{t("app.cdn")}</span>
                        <input
                            id="cfg-base"
                            type="text"
                            value={draft.base}
                            onChange={(e) => setDraft({ ...draft, base: e.target.value })}
                        />
                    </label>
                    <label>
                        <span>{t("app.concurrency")}</span>
                        <input
                            id="cfg-concurrency"
                            type="number"
                            min="1"
                            max="16"
                            value={draft.concurrency}
                            onChange={(e) => setDraft({ ...draft, concurrency: Number(e.target.value) })}
                        />
                    </label>
                    <small className="hint wide">{t("app.indexeddbHint")}</small>
                    <div className="langs">
                        <span>{t("app.langs")}</span>
                        {VOICE_LANGS.map((lang) => (
                            <label key={lang}>
                                <input
                                    type="checkbox"
                                    value={lang}
                                    checked={draft.langs.includes(lang)}
                                    onChange={(e) => toggleLang(lang, e.target.checked)}
                                />
                                {lang}
                            </label>
                        ))}
                    </div>
                    <button id="save-config" onClick={save}>{t("app.saveConfig")}</button>
                    <button id="refresh-index" onClick={onRefreshIndex}>{t("app.refreshIndex")}</button>
                </div>
            </details>
        </header>
    );
}
