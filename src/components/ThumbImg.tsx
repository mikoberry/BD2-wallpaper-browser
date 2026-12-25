interface Props {
    src?: string;
    fallback?: string;
    className: string;
}

/** Costume thumbnail with a secondary CDN fallback; hides itself if both fail. */
export function ThumbImg({ src, fallback, className }: Props) {
    if (!src) return null;
    return (
        <img
            className={className}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(e) => {
                const img = e.currentTarget;
                if (fallback && img.src !== fallback) {
                    img.src = fallback;
                } else {
                    img.style.display = "none";
                }
            }}
        />
    );
}
