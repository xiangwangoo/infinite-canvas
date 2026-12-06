import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { workbenchViteConfig } from "../../packages/workbench/vite";

import { agnesDevPrefix, agnesDevProxyMatch, agnesDevTarget } from "./agnes-dev";

const config = workbenchViteConfig(new URL("./", import.meta.url));
const localMeigenPrompts = new URL("../../data/meigen-portraits.json", import.meta.url);
const localMeigenRoute = "/__limitless-local/meigen-portraits.json";


export default {
    ...config,
    plugins: [
        ...(config.plugins ?? []),
        {
            name: "local-meigen-prompts",
            apply: "serve",
            config: () => ({
                define: { __LOCAL_MEIGEN_SOURCE_URL__: JSON.stringify(existsSync(localMeigenPrompts) ? localMeigenRoute : "") },
            }),
            configureServer(server: import("vite").ViteDevServer) {
                server.middlewares.use(async (req, res, next) => {
                    if (req.method !== "GET" || req.url?.split("?")[0] !== localMeigenRoute) return next();
                    if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "")) {
                        res.statusCode = 404;
                        res.end();
                        return;
                    }
                    try {
                        const bytes = await readFile(localMeigenPrompts);
                        res.setHeader("Content-Type", "application/json; charset=utf-8");
                        res.setHeader("Cache-Control", "no-store");
                        res.end(bytes);
                    } catch {
                        res.statusCode = 404;
                        res.end();
                    }
                });
            },
        } satisfies import("vite").Plugin,
    ],
    server: {
        ...config.server,
        proxy: {
            [agnesDevProxyMatch]: {
                target: agnesDevTarget,
                changeOrigin: true,
                rewrite: (path: string) => path.slice(agnesDevPrefix.length),
            },
        },
    },
};
