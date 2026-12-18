import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Pin the project root to this config's directory. Vite resolves a relative
// `root` against the process cwd, which would otherwise build the wallpaper app
// at the repo root when invoked from there.
const projectRoot = dirname(fileURLToPath(import.meta.url));

/**
 * asset-browser is a browser-only tool meant to be opened by double-clicking
 * its built index.html (file:// origin, no server, no Node). Vite normally
 * emits `<script type="module" crossorigin>` + an external CSS file, neither of
 * which works on file:// (module scripts are CORS-blocked from origin "null").
 * This plugin, after the build, converts the entry to a classic deferred script
 * and inlines the stylesheet — exactly what the main wallpaper's Lite build does.
 */
function fileUrlBuild() {
    return {
        name: "bd2:asset-browser-file-url",
        apply: "build" as const,
        enforce: "post" as const,
        writeBundle(options: { dir?: string }) {
            const outDir = options.dir ?? "dist";
            const htmlPath = resolve(outDir, "index.html");
            let html = readFileSync(htmlPath, "utf8");

            // <script type="module" crossorigin src="X"> -> <script defer src="X">
            html = html.replace(
                /<script type="module" crossorigin src="([^"]+)"><\/script>/g,
                (_m: string, src: string) => `<script defer src="${src}"></script>`,
            );
            // Inline the stylesheet and drop the (file://-unfriendly) link tag.
            html = html.replace(
                /[ \t]*<link rel="stylesheet" crossorigin href="([^"]+)">\n?/g,
                (_m: string, href: string) => {
                    const cssPath = resolve(outDir, href.replace(/^\.\//, ""));
                    try {
                        const css = readFileSync(cssPath, "utf8");
                        unlinkSync(cssPath);
                        return `    <style>\n${css}\n    </style>\n`;
                    } catch {
                        return _m;
                    }
                },
            );
            writeFileSync(htmlPath, html, "utf8");
        },
    };
}

export default defineConfig({
    root: projectRoot,
    base: "./",
    plugins: [react(), fileUrlBuild()],
    build: {
        outDir: "dist",
        emptyOutDir: false,
        target: "es2022",
        modulePreload: false,
        cssCodeSplit: false,
        rollupOptions: {
            output: { format: "iife", inlineDynamicImports: true },
        },
    },
});
