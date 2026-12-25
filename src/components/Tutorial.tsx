import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../useT";

type Side = "top" | "bottom" | "left" | "right" | "none";

interface Step {
    target: string;
    titleKey: string;
    bodyKey: string;
    prefer: Exclude<Side, "none">;
}

/** Steps point at real DOM anchors via CSS selectors so the copy stays in sync with the UI. */
const STEPS: Step[] = [
    {
        target: "#search",
        titleKey: "tutorial.step1Title",
        bodyKey: "tutorial.step1Body",
        prefer: "bottom",
    },
    {
        target: "#skin-list",
        titleKey: "tutorial.step2Title",
        bodyKey: "tutorial.step2Body",
        prefer: "right",
    },
    {
        target: "#download-all",
        titleKey: "tutorial.step3Title",
        bodyKey: "tutorial.step3Body",
        prefer: "bottom",
    },
    {
        target: ".pack-head-right",
        titleKey: "tutorial.step4Title",
        bodyKey: "tutorial.step4Body",
        prefer: "bottom",
    },
    {
        target: ".help-button",
        titleKey: "tutorial.step5Title",
        bodyKey: "tutorial.step5Body",
        prefer: "bottom",
    },
];

interface Rect { top: number; left: number; width: number; height: number }
interface Layout {
    spot: Rect | null;
    pop: { top: number; left: number; side: Side };
    arrow: { left?: number; top?: number };
}

const GAP = 14;
const PAD = 6;

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

function sameLayout(a: Layout | null, b: Layout): boolean {
    if (!a || a.pop.side !== b.pop.side) return false;
    const sameRect = (x: Rect | null, y: Rect | null) =>
        x === y || (!!x && !!y && x.top === y.top && x.left === y.left
            && x.width === y.width && x.height === y.height);
    return sameRect(a.spot, b.spot)
        && a.pop.top === b.pop.top && a.pop.left === b.pop.left
        && a.arrow.left === b.arrow.left && a.arrow.top === b.arrow.top;
}

function computeLayout(step: Step, popW: number, popH: number): Layout {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const el = document.querySelector(step.target);
    if (!el) {
        return {
            spot: null,
            pop: { top: Math.max(12, (vh - popH) / 2), left: Math.max(12, (vw - popW) / 2), side: "none" },
            arrow: {},
        };
    }
    const r = el.getBoundingClientRect();
    const spot: Rect = {
        top: r.top - PAD, left: r.left - PAD,
        width: r.width + PAD * 2, height: r.height + PAD * 2,
    };
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const order: Exclude<Side, "none">[] = [step.prefer];
    for (const side of ["bottom", "right", "top", "left"] as const) {
        if (!order.includes(side)) order.push(side);
    }
    // Pick the preferred side if it fits, otherwise the first side with room.
    const side = order.find((s) => {
        if (s === "bottom") return vh - r.bottom >= popH + GAP + 8;
        if (s === "top") return r.top >= popH + GAP + 8;
        if (s === "right") return vw - r.right >= popW + GAP + 8;
        return r.left >= popW + GAP + 8;
    }) ?? step.prefer;

    let top = 0, left = 0;
    const arrow: { left?: number; top?: number } = {};
    if (side === "bottom" || side === "top") {
        top = side === "bottom" ? r.bottom + GAP : r.top - popH - GAP;
        left = clamp(cx - popW / 2, 12, Math.max(12, vw - popW - 12));
        arrow.left = clamp(cx - left, 18, Math.max(18, popW - 18));
    } else {
        left = side === "right" ? r.right + GAP : r.left - popW - GAP;
        top = clamp(cy - popH / 2, 12, Math.max(12, vh - popH - 12));
        arrow.top = clamp(cy - top, 18, Math.max(18, popH - 18));
    }
    return { spot, pop: { top, left, side }, arrow };
}

interface Props {
    onClose: () => void;
}

export function Tutorial({ onClose }: Props) {
    const t = useT();
    const [index, setIndex] = useState(0);
    const [layout, setLayout] = useState<Layout | null>(null);
    const popRef = useRef<HTMLDivElement>(null);

    const step = STEPS[index];
    const last = index === STEPS.length - 1;

    const measure = useCallback(() => {
        const popW = popRef.current?.offsetWidth || 320;
        const popH = popRef.current?.offsetHeight || 210;
        const next = computeLayout(step, popW, popH);
        setLayout((prev) => sameLayout(prev, next) ? prev : next);
    }, [step]);

    useEffect(() => {
        measure();
        const timer = window.setInterval(measure, 250);
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", measure, true);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", measure, true);
        };
    }, [measure]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowRight") setIndex((i) => Math.min(STEPS.length - 1, i + 1));
            else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const pop = layout?.pop;
    return (
        <div className="tutorial-overlay" role="dialog" aria-modal="true" aria-label={t("tutorial.start")}>
            {layout?.spot && (
                <div
                    className="tutorial-spotlight"
                    style={{
                        top: layout.spot.top, left: layout.spot.left,
                        width: layout.spot.width, height: layout.spot.height,
                    }}
                />
            )}
            <div
                ref={popRef}
                className="tutorial-popover"
                style={pop ? { top: pop.top, left: pop.left } : { top: 120, left: 120 }}
            >
                {pop && pop.side !== "none" && (
                    <span
                        className={`tutorial-arrow arrow-${pop.side}`}
                        style={layout?.arrow}
                        aria-hidden="true"
                    />
                )}
                <div className="tutorial-popover-head">
                    <span className="tutorial-step-badge">
                        {t("tutorial.step", { n: index + 1, total: STEPS.length })}
                    </span>
                    <button type="button" className="tutorial-skip" onClick={onClose}>
                        {t("tutorial.skip")}
                    </button>
                </div>
                <h3>{t(step.titleKey)}</h3>
                <p>{t(step.bodyKey)}</p>
                <div className="tutorial-popover-foot">
                    <div className="tutorial-dots" aria-hidden="true">
                        {STEPS.map((s, i) => (
                            <span key={s.target} className={i === index ? "active" : ""} />
                        ))}
                    </div>
                    <div className="tutorial-nav">
                        {index > 0 && (
                            <button type="button" onClick={() => setIndex((i) => i - 1)}>
                                {t("tutorial.prev")}
                            </button>
                        )}
                        <button
                            type="button"
                            className="primary"
                            onClick={() => last ? onClose() : setIndex((i) => i + 1)}
                        >
                            {last ? t("tutorial.done") : t("tutorial.next")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
