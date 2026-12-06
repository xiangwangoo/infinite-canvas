import { appDatabase } from "@workbench/utils/indexed-db";
import localforage from "localforage";

import { runPromptSource, type RawPrompt } from "./prompt-source-runtime";
import { usePromptSourceStore } from "@workbench/stores/use-prompt-source-store";

import { MEIGEN_PROMPT_SOURCE_ID, type PromptSource } from "./prompt-source-presets";
import { classifyPrompt, curatedPromptTags, PEOPLE_CATEGORY, promptCategoryOrder, promptPeopleTags, promptStyleOrder } from "./prompt-taxonomy";
import { rankPromptCatalog, selectPromptHighlights } from "./prompt-selection";

export type Prompt = RawPrompt & {
    sourceId: string;
    sourceName?: string;
    category: string;
    githubUrl: string;
    restricted?: boolean;
};

export const ALL_PROMPTS_OPTION = "all";

export type PromptListResponse = {
    items: Prompt[];
    tags: string[];
    categories: string[];
    total: number;
};

export type PromptSourceStatus = {
    sourceId: string;
    count: number;
    lastSuccessAt: string;
    lastError: string;
};

export type PromptSourceRefreshResult = PromptSourceStatus & {
    sourceName: string;
    success: boolean;
};

export type PromptSourceRefreshSummary = {
    results: PromptSourceRefreshResult[];
    total: number;
    successCount: number;
    failureCount: number;
};

type SourceCache = PromptSourceStatus & {
    items: Prompt[];
    fetchedAt: number;
    signature: string;
};

const cacheTtlMs = 1000 * 60 * 60;
const refreshFailure = "提示词来源更新失败，请检查来源地址后重试。";
const promptCacheStore = localforage.createInstance({ name: appDatabase, storeName: "prompt_cache" });
const loadingSources = new Map<PromptSource, Promise<PromptSourceRefreshResult | null>>();
let refreshQueue = Promise.resolve();

function enabledSources() {
    return usePromptSourceStore.getState().sources.filter((source) => source.enabled);
}

function cacheKey(sourceId: string) {
    return `prompt-source:${sourceId}`;
}

function sourceSignature(source: PromptSource) {
    return JSON.stringify([source.name, source.url, source.homepage]);
}

function withSourceMeta(source: PromptSource, items: RawPrompt[]): Prompt[] {
    return items.map((item) => ({
        ...item,
        description: item.description || "",
        referenceImageUrls: Array.isArray(item.referenceImageUrls) ? item.referenceImageUrls : [],
        sourceId: source.id,
        category: source.name,
        githubUrl: item.sourceUrl || source.homepage,
    }));
}

async function readSourceCache(source: PromptSource) {
    const cache = await promptCacheStore.getItem<SourceCache>(cacheKey(source.id));
    return cache?.signature === sourceSignature(source) ? cache : null;
}

async function refreshSourceRecord(source: PromptSource): Promise<PromptSourceRefreshResult | null> {
    if (!usePromptSourceStore.getState().sources.includes(source)) return null;
    const request = new AbortController();
    const unsubscribe = usePromptSourceStore.subscribe(({ sources }) => {
        if (!sources.includes(source)) request.abort();
    });
    try {
        const previous = await readSourceCache(source);
        if (request.signal.aborted) return null;
        let items: Prompt[];
        let fetchedAt: number;
        let lastSuccessAt: string;
        let lastError = "";
        try {
            items = withSourceMeta(source, await runPromptSource(source, { signal: request.signal }));
            fetchedAt = Date.now();
            lastSuccessAt = new Date(fetchedAt).toISOString();
        } catch (error) {
            if (request.signal.aborted) return null;
            console.error("[prompts] refresh source", error);
            items = previous?.items ?? [];
            fetchedAt = previous?.fetchedAt ?? 0;
            lastSuccessAt = previous?.lastSuccessAt ?? "";
            lastError = refreshFailure;
        }
        if (request.signal.aborted) return null;
        const cache: SourceCache = { sourceId: source.id, items, count: items.length, lastSuccessAt, fetchedAt, lastError, signature: sourceSignature(source) };
        await promptCacheStore.setItem(cacheKey(source.id), cache);
        return request.signal.aborted ? null : { sourceId: source.id, sourceName: source.name, count: items.length, lastSuccessAt, lastError, success: !lastError };
    } finally {
        unsubscribe();
    }
}

function getOrStartRefresh(source: PromptSource) {
    const current = loadingSources.get(source);
    if (current) return current;
    // 手动刷新、定时刷新和缓存更新共用队列，为本地数据与画布连接留出通道。
    const loading = refreshQueue.then(() => refreshSourceRecord(source)).finally(() => loadingSources.delete(source));
    refreshQueue = loading.then(() => undefined, () => undefined);
    loadingSources.set(source, loading);
    return loading;
}

async function getSourcePrompts(source: PromptSource): Promise<Prompt[]> {
    // Read the local selection directly so edits do not wait for the remote feed cache.
    if (source.id === MEIGEN_PROMPT_SOURCE_ID && source.url === "/__limitless-local/meigen-portraits.json") {
        return withSourceMeta(source, await runPromptSource(source));
    }
    const cached = await readSourceCache(source);
    if (!usePromptSourceStore.getState().sources.includes(source)) return [];
    if (cached) {
        const stale = Date.now() - cached.fetchedAt >= cacheTtlMs;
        if (stale) void getOrStartRefresh(source).catch(() => undefined);
        return withSourceMeta(source, cached.items);
    }
    const result = await getOrStartRefresh(source);
    if (!result) return [];
    if (!result.success) throw new Error(result.lastError);
    const latest = await readSourceCache(source);
    return usePromptSourceStore.getState().sources.includes(source) ? latest?.items ?? [] : [];
}

async function getAllPrompts(sourceId?: string): Promise<Prompt[]> {
    const settled = await Promise.all(
        enabledSources().filter((source) => !sourceId || source.id === sourceId).map(async (source) => {
            try {
                return await getSourcePrompts(source);
            } catch {
                return [];
            }
        }),
    );
    return settled.flat();
}

export async function fetchPrompts({ keyword = "", tag = [], category = ALL_PROMPTS_OPTION, page = 1, pageSize = 20, withPreview = false, curated = false, sourceId }: { keyword?: string; tag?: string[]; category?: string; page?: number; pageSize?: number; withPreview?: boolean; curated?: boolean; sourceId?: string } = {}) {
    const builtIn = new Set(enabledSources().filter((source) => source.builtIn).map((source) => source.id));
    const items = rankPromptCatalog((await getAllPrompts(sourceId))
        .filter((item) => !withPreview || [item.coverUrl, ...item.referenceImageUrls].some((url) => url?.trim()))
        .map(browsePrompt), sourceId && !curated ? new Set() : builtIn, MEIGEN_PROMPT_SOURCE_ID);
    const normalizedKeyword = keyword.trim().toLowerCase();
    const normalizedPage = Math.max(1, page);
    const normalizedPageSize = Math.max(1, Math.min(100, pageSize));
    const withoutTagFilter = filterPrompts(items, { keyword: normalizedKeyword, category, tags: [] });
    const matching = tag.length ? filterPrompts(withoutTagFilter, { keyword: "", category: ALL_PROMPTS_OPTION, tags: tag }) : withoutTagFilter;
    const filtered = curated && !normalizedKeyword ? selectPromptHighlights(matching, builtIn) : matching;
    const available = new Set(items.map((item) => item.category));
    const categories = promptCategoryOrder.filter((group) => available.has(group));

    return {
        items: filtered.slice((normalizedPage - 1) * normalizedPageSize, normalizedPage * normalizedPageSize),
        tags: collectTags(withoutTagFilter, category),
        categories,
        total: filtered.length,
    };
}

export async function fetchSourcePrompts(sourceId: string): Promise<Prompt[]> {
    const source = usePromptSourceStore.getState().sources.find((item) => item.id === sourceId);
    if (!source) throw new Error("提示词来源不存在");
    return (await getSourcePrompts(source)).map(browsePrompt);
}

function browsePrompt(item: Prompt): Prompt {
    const category = classifyPrompt(item);
    const restricted = item.tags.some((tag) => /^(?:nsfw|r[\s-]?18|成人内容|不宜展示)$/i.test(tag.trim()));
    return { ...item, sourceName: item.sourceName ?? item.category, category, tags: curatedPromptTags(item, category), restricted };
}

export async function refreshSource(sourceId: string): Promise<PromptSourceRefreshResult> {
    const source = usePromptSourceStore.getState().sources.find((item) => item.id === sourceId);
    if (!source) throw new Error("提示词来源不存在");
    const result = await getOrStartRefresh(source);
    if (!result) throw new Error("提示词来源已更改，请重新拉取。");
    if (!result.success) throw new Error(result.lastError);
    return result;
}

export async function refreshAllSources(): Promise<PromptSourceRefreshSummary> {
    const results = await Promise.all(enabledSources().map(getOrStartRefresh));
    return summarizeRefresh(results);
}

export async function refreshDueSources(maxAgeMs: number): Promise<PromptSourceRefreshSummary> {
    const sources = await Promise.all(
        enabledSources().map(async (source) => {
            const cached = await readSourceCache(source);
            const lastSuccess = cached?.lastSuccessAt ? new Date(cached.lastSuccessAt).getTime() : 0;
            return !lastSuccess || Boolean(cached?.lastError) || Date.now() - lastSuccess >= maxAgeMs ? source : null;
        }),
    );
    const results = await Promise.all(sources.filter((source): source is PromptSource => Boolean(source)).map(getOrStartRefresh));
    return summarizeRefresh(results);
}

export async function fetchPromptSourceStatuses(): Promise<Record<string, PromptSourceStatus>> {
    const entries = await Promise.all(
        usePromptSourceStore.getState().sources.map(async (source) => {
            const cache = await readSourceCache(source);
            return [source.id, { sourceId: source.id, count: cache?.items?.length || 0, lastSuccessAt: cache?.lastSuccessAt || "", lastError: cache?.lastError ? refreshFailure : "" }] as const;
        }),
    );
    return Object.fromEntries(entries);
}

function summarizeRefresh(completed: (PromptSourceRefreshResult | null)[]): PromptSourceRefreshSummary {
    const results = completed.filter((result) => result !== null);
    return {
        results,
        total: results.reduce((total, item) => total + item.count, 0),
        successCount: results.filter((item) => item.success).length,
        failureCount: results.filter((item) => !item.success).length,
    };
}

function filterPrompts(items: Prompt[], options: { keyword: string; category: string; tags: string[] }) {
    const people = options.tags.filter((tag) => promptPeopleTags.includes(tag));
    const styles = options.tags.filter((tag) => !promptPeopleTags.includes(tag));
    return items.filter((item) => {
        if (isActiveOption(options.category) && item.category !== options.category && item.sourceName !== options.category) return false;
        if (people.length && !people.some((tag) => item.tags.includes(tag))) return false;
        if (styles.length && !styles.some((tag) => item.tags.includes(tag))) return false;
        if (!options.keyword) return true;
        return [item.title, item.prompt, item.description, item.category, ...item.tags].join(" ").toLowerCase().includes(options.keyword);
    });
}

function collectTags(items: Prompt[], category: string) {
    const tags = new Set(items.flatMap((item) => item.tags));
    return [...(category === PEOPLE_CATEGORY ? promptPeopleTags : []), ...promptStyleOrder].filter((tag) => tags.has(tag));
}

function isActiveOption(value: string) {
    return value && value !== ALL_PROMPTS_OPTION && value !== "全部";
}

export function formatPromptDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
