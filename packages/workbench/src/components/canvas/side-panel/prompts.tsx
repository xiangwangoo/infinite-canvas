import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ListEmpty } from "@workbench/components/ui/list-empty";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { SidePanelSearch } from "./search";
import { FileText, Plus } from "lucide-react";
import type { PluginCanvasSideTab } from "@infinite-canvas/plugin-sdk";
import { canvasInsertAsset } from "@infinite-canvas/plugin-sdk/builtin";
import { getPluginErrorMessage } from "@infinite-canvas/shared/plugins";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { runPluginCallback } from "@workbench/lib/plugins/runtime";
import { PromptDetailDialog } from "@workbench/components/prompts/prompt-detail-dialog";
import { ALL_PROMPTS_OPTION, type Prompt } from "@workbench/services/api/prompts";
import { usePromptList } from "@workbench/components/prompts/use-prompt-list";
import { PromptFilters, PromptLoading } from "@workbench/components/prompts/prompt-list-controls";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { CANVAS_PREVIEW_LEAVE_MS } from "@workbench/stores/use-canvas-side-panel-store";

function promptPreviewCanvas(element: HTMLElement) {
    return element.closest("[data-prompt-preview-workspace]")?.querySelector<HTMLElement>("[data-prompt-preview-canvas]") ?? null;
}

export function CanvasPromptsTab({ ctx, view }: ComponentProps<PluginCanvasSideTab["Content"]>) {
    const [keyword, setKeyword] = useState("");
    const [category, setCategory] = useState(ALL_PROMPTS_OPTION);
    const { query, items, categories, tags, selectedTags, toggleTag } = usePromptList({ keyword, category });
    const [detail, setDetail] = useState<{ item: Prompt; container: HTMLElement | null; hover: boolean } | null>(null);
    const leaveTimer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

    const cancelLeave = () => window.clearTimeout(leaveTimer.current);
    const closeHover = () => setDetail((current) => current?.hover ? null : current);
    const scheduleLeave = () => {
        cancelLeave();
        leaveTimer.current = window.setTimeout(closeHover, CANVAS_PREVIEW_LEAVE_MS);
    };
    const openDetail = (item: Prompt, trigger: HTMLElement, hover: boolean) => {
        if (ctx.signal.aborted || (hover && detail && !detail.hover)) return;
        cancelLeave();
        setDetail({ item, container: promptPreviewCanvas(trigger), hover });
    };
    const copyPrompt = async (prompt: string) => {
        if (ctx.signal.aborted) return;
        try {
            await runPluginCallback(ctx, "builtin:prompts", "copy", () => navigator.clipboard.writeText(prompt));
            if (!ctx.signal.aborted) toast.success("已复制提示词", workbenchMessageOptions.success);
        } catch {
            if (!ctx.signal.aborted) toast.error("复制失败", workbenchMessageOptions.error);
        }
    };
    const closeDetail = () => {
        cancelLeave();
        setDetail(null);
    };
    const insertPrompt = async (item: Prompt) => {
        if (ctx.signal.aborted) return;
        closeDetail();
        try {
            await ctx.commands.execute(canvasInsertAsset, { asset: { kind: "text", content: item.prompt, title: item.title }, position: view.getCenter() }, { scope: ctx.scope });
            if (!ctx.signal.aborted) toast.success("已添加到画布", workbenchMessageOptions.success);
        } catch (error) {
            if (!ctx.signal.aborted) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error);
        }
    };
    return <div className="flex h-full flex-col">
        <div className="px-3 pb-2.5 pt-1"><SidePanelSearch placeholder="搜索提示词" value={keyword} onChange={setKeyword} /></div>
        <div className="shrink-0 px-3 pb-2.5"><PromptFilters className="space-y-2" categories={categories} tags={tags} selectedCategory={category} selectedTags={selectedTags} onCategoryChange={setCategory} onTagChange={toggleTag} /></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" onScroll={closeHover}>
            {query.isLoading ? <PromptLoading className="py-10" /> : query.isError ? <button type="button" onClick={() => void query.refetch()} className="w-full py-4 text-xs opacity-65">加载失败，点击重试</button>
                : items.length ? <div className="space-y-1">
                    {items.map((item) => <PromptRow key={`${item.sourceId}:${item.id}`} item={item} onInsert={() => void insertPrompt(item)} onView={(trigger, fromMouse) => openDetail(item, trigger, fromMouse)}
                        onPreview={(row) => openDetail(item, row, true)} onPreviewEnd={scheduleLeave} />)}
                    {query.hasNextPage && <button type="button" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} className="w-full rounded-md py-2 text-xs opacity-70 hover:opacity-100">{query.isFetchingNextPage ? "加载中…" : "加载更多"}</button>}
                </div> : <ListEmpty text="没有找到匹配的提示词" className="pt-10" />}
        </div>
        <PromptDetailDialog prompt={detail?.item ?? null} container={detail?.container} constrainToContainer
            hoverPreview={detail?.hover ? { onEnter: cancelLeave, onLeave: scheduleLeave } : undefined}
            onClose={closeDetail} onCopy={(prompt) => void copyPrompt(prompt)}
            onAddToCanvas={(item) => void insertPrompt(item)} />
    </div>;
}

function PromptRow({ item, onInsert, onView, onPreview, onPreviewEnd }: {
    item: Prompt;
    onInsert: () => void;
    onView: (trigger: HTMLElement, fromMouse: boolean) => void;
    onPreview: (row: HTMLElement) => void;
    onPreviewEnd: () => void;
}) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const [coverFailed, setCoverFailed] = useState(false);
    const pressedWithMouse = useRef(false);
    return <div data-canvas-prompt-row className="relative flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-black/5 dark:hover:bg-white/5"
        onPointerEnter={(event) => { if (event.pointerType === "mouse") onPreview(event.currentTarget); }} onPointerLeave={onPreviewEnd}>
        <button type="button" onPointerDown={(event) => { pressedWithMouse.current = event.pointerType === "mouse"; }}
            onClick={(event) => onView(event.currentTarget, event.detail > 0 && pressedWithMouse.current)} aria-label={`查看详情：${item.title}`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left">
            {item.coverUrl && !coverFailed ? <img onError={() => setCoverFailed(true)} src={item.coverUrl} alt="" className="size-10 shrink-0 rounded-md object-cover" loading="lazy" /> : <span className="grid size-10 shrink-0 place-items-center rounded-md" style={{ background: theme.node.panel }}><FileText className="size-4 opacity-50" /></span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium leading-snug">{item.title}</span><span className="mt-0.5 block truncate text-xs leading-snug opacity-50">{item.prompt}</span></span>
        </button>
        <button type="button" onClick={onInsert} className="grid size-6 shrink-0 place-items-center rounded-md opacity-60 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10" style={{ color: theme.toolbar.activeText }} aria-label="插入画布" title="插入画布"><Plus className="size-3.5" /></button>
    </div>;
}
