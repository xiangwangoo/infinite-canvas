import { useEffect, useMemo, useState } from "react";
import { type InfiniteData, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";

import { ALL_PROMPTS_OPTION, fetchPrompts, type PromptListResponse } from "@workbench/services/api/prompts";
import { promptPeopleTags } from "@workbench/services/api/prompt-taxonomy";
import { usePromptSourceStore } from "@workbench/stores/use-prompt-source-store";

export const PROMPT_PAGE_SIZE = 20;

export function usePromptList({ keyword, category, enabled = true, withPreview = false, featuredOnly = false, sourceId }: { keyword: string; category: string; enabled?: boolean; withPreview?: boolean; featuredOnly?: boolean; sourceId?: string }) {
    const queryClient = useQueryClient();
    const enabledSources = usePromptSourceStore((state) => state.sources)
        .filter((source) => source.enabled).map(({ id, url }) => [id, url]);
    const [tagSelection, setTagSelection] = useState({ category, tags: [] as string[] });
    const tags = tagSelection.category === category ? tagSelection.tags : [];
    const toggleTag = (tag: string) => setTagSelection((previous) => {
        const active = previous.category === category ? previous.tags : [];
        const styles = active.filter((item) => !promptPeopleTags.includes(item));
        if (tag === ALL_PROMPTS_OPTION) return { category, tags: styles };
        if (promptPeopleTags.includes(tag)) return { category, tags: [...styles, tag] };
        return { category, tags: active.includes(tag) ? active.filter((item) => item !== tag) : [...active, tag] };
    });
    const [debouncedKeyword, setDebouncedKeyword] = useState(keyword);
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedKeyword(keyword), 300);
        return () => clearTimeout(timer);
    }, [keyword]);
    const query = useInfiniteQuery({
        queryKey: ["prompts", debouncedKeyword, tags, category, withPreview, featuredOnly, sourceId, enabledSources],
        queryFn: ({ pageParam }) => fetchPrompts({ keyword: debouncedKeyword, tag: tags, category, withPreview, curated: featuredOnly, sourceId, page: pageParam, pageSize: PROMPT_PAGE_SIZE }),
        initialPageParam: 1,
        getNextPageParam: (lastPage, pages) => (pages.reduce((total, page) => total + page.items.length, 0) < lastPage.total ? pages.length + 1 : undefined),
        enabled,
    });
    const firstPage = query.data?.pages[0];
    // 切三级标签等结果返回时，筛选栏继续用同一分类的未细分选项，不跟着结果闪动。
    const filters = firstPage ?? queryClient.getQueryData<InfiniteData<PromptListResponse>>(
        ["prompts", debouncedKeyword, [], category, withPreview, featuredOnly, sourceId, enabledSources],
    )?.pages[0];
    return {
        query,
        selectedTags: tags,
        toggleTag,
        items: useMemo(() => query.data?.pages.flatMap((page) => page.items) || [], [query.data?.pages]),
        tags: useMemo(() => [ALL_PROMPTS_OPTION, ...(filters?.tags || [])], [filters?.tags]),
        categories: filters?.categories ?? [],
        total: firstPage?.total || 0,
    };
}
