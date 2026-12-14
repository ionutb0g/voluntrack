import { svelteDevtools } from "@sveltejs/vite-devtools-svelte";
import { defineConfig, lazyPlugins } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-static";
import {withPwa} from '@vite-pwa/sveltekit'
 
export default defineConfig({
    server: {
        proxy: { "/api/": { target: "http://127.0.0.1:8001", changeOrigin: false } },
        allowedHosts: ["macbook-ionut.tailcc56f2.ts.net","mac-mini-ionut.tailcc56f2.ts.net"],
    },
    fmt: {
        svelte: true,
        tabWidth: 4,
    },

    lint: {
        jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
        rules: { "vite-plus/prefer-vite-plus-imports": "error" },
        options: { typeAware: true, typeCheck: true },
    },
    plugins: lazyPlugins(() => [
        svelteDevtools(),
        tailwindcss(),
        withPwa(
            {
            compilerOptions: {
                // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
                runes: ({ filename }) =>
                    filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
                experimental: { async: true },
            },
            // SPA fallback for dynamic routes (nginx: try_files $uri $uri/ /200.html).
            adapter: adapter({ fallback: "200.html" }),
        },
        {        
            // strategies: "build-sw",
            // buildSW: {swSrc: "./src/sw.ts"},
            manifest: {
                name: "Voluntrack",
                short_name: "Volntrack",
                description: "Volunteer managing app",
                theme_color: "#ffffff",
                lang: "ro",
                orientation: 'portrait',
                icons: [
                    {
                        src: "favicon-96x96.png",
                        sizes: "96x96",
                        type: "image/png"
                    },
                    {
                        src: "web-app-manifest-192x192.png",
                        sizes: "192x192",
                        type: "image/png"
                    },
                    {
                        src: "web-app-manifest-512x512.png",
                        sizes: "512x512",
                        type: "image/png"
                    }
                ]
            },

        }
        )
    ]),
    test: {
        expect: { requireAssertions: true },
        projects: [
            {
                extends: "./vite.config.ts",
                test: {
                    name: "client",
                    browser: {
                        enabled: true,
                        provider: playwright(),
                        instances: [{ browser: "chromium", headless: true }],
                    },
                    include: ["src/**/*.svelte.{test,spec}.{js,ts}"],
                    exclude: ["src/lib/server/**"],
                },
            },

            {
                extends: "./vite.config.ts",
                test: {
                    name: "server",
                    environment: "node",
                    include: ["src/**/*.{test,spec}.{js,ts}"],
                    exclude: ["src/**/*.svelte.{test,spec}.{js,ts}"],
                },
            },
        ],
    },
    devtools: {
        apply: "serve",
        clientAuth: true,
        allowedOrigins: ["https://macbook-ionut.tailcc56f2.ts.net","https://mac-mini-ionut.tailcc56f2.ts.net"],
        enabled: false,
    },
});
