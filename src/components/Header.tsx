import { LOCALES, type Locale, setLocale } from "../i18n";
import { useT } from "../useT";

interface Props {
    locale: Locale;
    meta: string;
}

export function Header({ meta, locale }: Props) {
    const t = useT();

    return (
        <header>
            <div className="brand">
                <h1 data-i18n="app.title">{t("app.title")}</h1>
                <span id="meta" className="muted">{meta}</span>
            </div>
            <div className="locale-picker">
                <label htmlFor="lang-picker">{t("app.language")}</label>
                <select id="lang-picker" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
                    {LOCALES.map((l) => (
                        <option key={l.code} value={l.code}>{l.native}</option>
                    ))}
                </select>
            </div>
        </header>
    );
}
