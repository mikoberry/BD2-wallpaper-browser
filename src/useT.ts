import { useSyncExternalStore } from "react";
import { subscribeLocale, getLocale, t } from "./i18n";

/** Re-render the calling component whenever the UI locale changes. */
export function useT(): (key: string, vars?: Record<string, string | number>) => string {
    useSyncExternalStore(subscribeLocale, getLocale, getLocale);
    return t;
}
