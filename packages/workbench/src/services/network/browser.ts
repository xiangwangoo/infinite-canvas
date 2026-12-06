import { normalizeLocalProxyUrl, useConfigStore } from "@workbench/stores/use-config-store";
import type { NetworkAdapter } from "./runtime";

export function createBrowserNetwork(mapDevUrl?: (url: string) => string | undefined): NetworkAdapter {
    return {
        kind: "browser",
        url(url, mode) {
            const devUrl = mode === "sync" ? undefined : mapDevUrl?.(url);
            if (devUrl) return devUrl;
            const { proxyEnabled, proxyUrl } = useConfigStore.getState().config;
            if (!proxyEnabled || !/^https?:\/\//i.test(url)) return url;
            const base = normalizeLocalProxyUrl(proxyUrl);
            if (!base || url.startsWith(`${base}/`)) return url;
            return mode === "sync" ? `${base}/_sync/${encodeURIComponent(url)}` : `${base}/${url}`;
        },
    };
}
