import { useEffect, useMemo, useState, useSyncExternalStore, type ComponentProps } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { SidePanelSearch } from "./search";
import { Check, ChevronRight, Download, Eye, FileText, Image as ImageIcon, LayoutGrid, ListChecks, Music2, Rows3, Square, Type, Video } from "lucide-react";
import type { PluginCanvasSideTab, ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { hasNodeMedia } from "@workbench/lib/media-source";
import { nodePreviewImage } from "@infinite-canvas/plugin-sdk/builtin";
import { getPluginErrorMessage, PluginError } from "@infinite-canvas/shared/plugins";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { getNodeDefinition, readNodeResource, useNodeRegistryVersion } from "@workbench/lib/canvas/node-registry";
import { loadImagePreview, previewUrlFor, subscribeImagePreviews, getImagePreviewRevision } from "@workbench/services/image-storage";
import { canvasPreviewAnchor, useCanvasSidePanelStore } from "@workbench/stores/use-canvas-side-panel-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { hostActions } from "@workbench/lib/canvas/host-actions";

const NODE_TYPE_ICON: Record<string, typeof Square> = {
    [CanvasNodeType.Image]: ImageIcon,
    [CanvasNodeType.Video]: Video,
    [CanvasNodeType.Audio]: Music2,
    [CanvasNodeType.Text]: Type,
    [CanvasNodeType.Group]: Square,
};
const STATUS_COLOR: Record<string, string> = { success: "#22c55e", loading: "#f59e0b", error: "#ef4444", idle: "transparent" };
const toolbarControl = "grid size-7 shrink-0 place-items-center rounded-md opacity-70 transition hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 dark:hover:bg-white/10";
const nodeFilters = [["all", "全部"], [CanvasNodeType.Image, "图片"], [CanvasNodeType.Video, "视频"], [CanvasNodeType.Text, "文本"], [CanvasNodeType.Audio, "音频"], [CanvasNodeType.Group, "分组"]] as const;

function nodeCanExpand(node: ReadonlyCanvasNode) {
    return (node.type === CanvasNodeType.Image || node.type === CanvasNodeType.Video) && hasNodeMedia(node);
}

function nodePreviewText(node: ReadonlyCanvasNode) {
    if (node.type === CanvasNodeType.Text) return node.metadata?.content || node.metadata?.prompt || "";
    return getNodeDefinition(node.type)?.title || node.type;
}

export function CanvasNodesTab({ ctx, view }: ComponentProps<PluginCanvasSideTab["Content"]>) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const canvas = useMemo(() => ctx.canvas(), [ctx]);
    const snapshot = useSyncExternalStore(canvas.subscribe, canvas.getSnapshot);
    const nodes = snapshot.nodes;
    const registryVersion = useNodeRegistryVersion((state) => state.version);
    const resources = useMemo(() => new Map(nodes.map((node) => [node.id, readNodeResource(node, "render", ctx.scope)])), [nodes, ctx.scope, registryVersion]);
    const [failedPreviews, setFailedPreviews] = useState<Record<string, string>>({});
    useEffect(() => { for (const resource of resources.values()) if (resource?.kind === "image" || resource?.kind === "video") void loadImagePreview(resource.storageKey); }, [resources]);
    const selectedNodeIds = new Set(snapshot.selection.nodeIds);
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const [keyword, setKeyword] = useState("");
    const [typeFilter, setTypeFilter] = useState<string>("all");
    const [selectMode, setSelectMode] = useState(false);
    const [checked, setChecked] = useState<Set<string>>(new Set());
    const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
    const [exporting, setExporting] = useState(false);
    const nodeViewMode = useCanvasSidePanelStore((state) => state.nodeViewMode);
    const setNodeViewMode = useCanvasSidePanelStore((state) => state.setNodeViewMode);
    const matchingNodes = useMemo(() => {
        const query = keyword.toLowerCase();
        if (!query) return nodes;
        return nodes.filter((node) => [node.title, node.metadata?.content, node.metadata?.prompt].filter(Boolean).join(" ").toLowerCase().includes(query));
    }, [nodes, keyword]);
    const typeCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const { type } of matchingNodes) counts.set(type, (counts.get(type) ?? 0) + 1);
        return counts;
    }, [matchingNodes]);
    const countFor = (type: string) => type === "all" ? matchingNodes.length : (typeCounts.get(type) ?? 0);
    const filtered = useMemo(() => typeFilter === "all" ? matchingNodes : matchingNodes.filter((node) => node.type === typeFilter), [matchingNodes, typeFilter]);
    const treeRows = useMemo(() => {
        const filteredIds = new Set(filtered.map((node) => node.id));
        const groups = new Set(nodes.filter((node) => node.type === CanvasNodeType.Group).map((node) => node.id));
        const children = new Map<string, ReadonlyCanvasNode[]>();
        filtered.forEach((node) => {
            const groupId = node.metadata?.groupId;
            if (groupId && groups.has(groupId)) children.set(groupId, [...(children.get(groupId) || []), node]);
        });
        return nodes.flatMap((node) => {
            if (node.metadata?.groupId && groups.has(node.metadata.groupId)) return [];
            if (node.type !== CanvasNodeType.Group) return filteredIds.has(node.id) ? [{ node, depth: 0, hasChildren: false }] : [];
            const groupChildren = children.get(node.id) || [];
            if (!filteredIds.has(node.id) && !groupChildren.length) return [];
            return [{ node, depth: 0, hasChildren: groupChildren.length > 0 }, ...(collapsedGroups.has(node.id) ? [] : groupChildren.map((child) => ({ node: child, depth: 1, hasChildren: false })))];
        });
    }, [collapsedGroups, filtered, nodes]);
    const exitSelect = () => { setSelectMode(false); setChecked(new Set()); };
    const toggleChecked = (id: string) => setChecked((previous) => {
        const next = new Set(previous);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
    });
    const visibleIds = nodeViewMode === "grid" ? filtered.map((node) => node.id) : treeRows.map(({ node }) => node.id);
    const checkedCount = nodes.filter((node) => checked.has(node.id)).length;
    const allChecked = visibleIds.length > 0 && visibleIds.every((id) => checked.has(id));
    const toggleVisible = () => setChecked((previous) => {
        const next = new Set(previous);
        for (const id of visibleIds) allChecked ? next.delete(id) : next.add(id);
        return next;
    });
    const filterLabel = nodeFilters.find(([value]) => value === typeFilter)?.[1];
    const emptyLabel = nodes.length ? "没有符合条件的节点" : "画布暂无节点";
    const hoverNode = (nodeId: string | null) => {
        if (ctx.signal.aborted) return;
        try { view.setHoverNode(nodeId); }
        catch (error) { if (!ctx.signal.aborted) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error); }
    };
    useEffect(() => () => useCanvasSidePanelStore.setState({ nodeLightbox: null }), []);
    const expandNode = (node: ReadonlyCanvasNode) => {
        hoverNode(null);
        useCanvasSidePanelStore.setState({ nodeLightbox: node });
    };
    const activateNode = (node: ReadonlyCanvasNode) => {
        if (ctx.signal.aborted) return;
        hoverNode(null);
        void view.focusNode(node.id).catch((error) => { if (!ctx.signal.aborted && !(error instanceof PluginError && (error.code === "PLUGIN_INACTIVE" || error.code === "PLUGIN_SCOPE_CLOSED"))) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error); });
    };
    const handleExport = async () => {
        if (ctx.signal.aborted) return;
        const nodeIds = canvas.getSnapshot().nodes.filter((node) => checked.has(node.id)).map((node) => node.id);
        if (!nodeIds.length) return;
        setExporting(true);
        const notice = toast.loading("正在导出选中元素…", { className: "workbench-message", duration: Infinity });
        try {
            await hostActions.canvasExportNodes({ nodeIds }, ctx.signal);
            if (ctx.signal.aborted) return;
            toast.success(`已导出 ${nodeIds.length} 个元素`, workbenchMessageOptions.success);
            exitSelect();
        } catch (error) {
            if (!ctx.signal.aborted) {
                console.error("[canvas] export selected nodes", error);
                toast.error("所选元素未能完整导出，请确认元素和原文件仍可用后重试。", workbenchMessageOptions.error);
            }
        } finally {
            toast.dismiss(notice);
            if (!ctx.signal.aborted) setExporting(false);
        }
    };

    return <div className="flex h-full flex-col" onMouseLeave={() => hoverNode(null)}>
        <div className="flex items-center gap-2 px-3 pb-2.5 pt-1">
            <Select value={typeFilter} onValueChange={(value) => { hoverNode(null); setTypeFilter(value); }}>
                <SelectTrigger size="sm" data-node-type-filter aria-label="筛选节点" title={"筛选节点：" + filterLabel}
                    className="h-7! shrink-0 gap-1.5 rounded-md! px-2 text-xs shadow-none dark:bg-transparent"
                    style={typeFilter !== "all" ? { color: theme.toolbar.activeText, background: theme.toolbar.activeBg, opacity: 1 } : undefined}>
                    <SelectValue>{filterLabel} <span className="tabular-nums opacity-60">({countFor(typeFilter)})</span></SelectValue>
                </SelectTrigger>
                <SelectContent align="start" position="popper" className="z-[1000]" style={{ background: theme.toolbar.panel, color: theme.node.text, borderColor: theme.toolbar.border }}>
                    {nodeFilters.map(([value, label]) => <SelectItem key={value} value={value} textValue={label}>{label} <span className="tabular-nums opacity-60">({countFor(value)})</span></SelectItem>)}
                </SelectContent>
            </Select>
            <span className="sr-only" aria-live="polite">{filtered.length} 个节点</span>
            <button type="button" aria-label="批量选择节点" title={selectMode ? "退出批量选择" : "批量选择（仅当前画布）"} aria-pressed={selectMode}
                onClick={() => { hoverNode(null); selectMode ? exitSelect() : setSelectMode(true); }}
                className={`ml-auto ${toolbarControl}`} style={selectMode ? { color: theme.toolbar.activeText, background: theme.toolbar.activeBg, opacity: 1 } : undefined}>
                <ListChecks className="size-3.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => { setNodeViewMode(nodeViewMode === "grid" ? "list" : "grid"); }} className={toolbarControl} title={nodeViewMode === "grid" ? "切换为列表" : "切换为缩略图"} aria-label={nodeViewMode === "grid" ? "切换为列表" : "切换为缩略图"}>
                {nodeViewMode === "grid" ? <Rows3 className="size-3.5" /> : <LayoutGrid className="size-3.5" />}
            </button>
        </div>
        <div className="px-3 pb-2.5"><SidePanelSearch placeholder="搜索节点" value={keyword} onChange={setKeyword} /></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" onScroll={() => hoverNode(null)}>
            {nodeViewMode === "grid" ? filtered.length ? <div className="grid gap-2 px-1 [grid-template-columns:repeat(auto-fill,minmax(88px,1fr))]">
                {filtered.map((node) => {
                    const Icon = NODE_TYPE_ICON[node.type] || FileText;
                    const resource = resources.get(node.id);
                    const preview = resource?.kind === "image" || resource?.kind === "video" ? previewUrlFor(resource.storageKey) : undefined;
                    const isChecked = checked.has(node.id);
                    const active = selectMode ? isChecked : selectedNodeIds.has(node.id);
                    return <button key={node.id} type="button" data-node-item onClick={(event) => { if (selectMode) toggleChecked(node.id); else if (nodeCanExpand(node) && event.target instanceof Element && event.target.closest("[data-node-thumbnail]")) expandNode(node); else activateNode(node); }} onPointerEnter={(event) => { if (event.pointerType !== "touch" && !selectMode) { useCanvasSidePanelStore.setState({ previewAnchor: canvasPreviewAnchor(node.id, event.currentTarget) }); hoverNode(node.id); } }} onPointerLeave={() => hoverNode(null)} className="group relative flex min-w-0 flex-col rounded-lg p-1 text-left transition hover:bg-black/5 dark:hover:bg-white/5" style={active ? { background: theme.toolbar.activeBg } : undefined} title={selectMode ? undefined : "定位到节点"}>
                        <span data-node-thumbnail className={cn("relative grid aspect-square w-full place-items-center overflow-hidden rounded-md", !selectMode && nodeCanExpand(node) && "cursor-zoom-in")}>
                            {preview && failedPreviews[node.id] !== preview ? <img src={preview} alt={node.title} onError={() => setFailedPreviews((value) => ({ ...value, [node.id]: preview }))} className="size-full object-cover" /> : <Icon className="size-6 opacity-60" />}
                            {selectMode ? <span className="absolute left-1 top-1"><CheckMark checked={isChecked} /></span> : null}
                            {node.metadata?.status && node.metadata.status !== "idle" ? <span className="absolute right-1 top-1 size-1.5 rounded-full" style={{ background: STATUS_COLOR[node.metadata.status] || "transparent" }} /> : null}
                        </span>
                        <span className="mt-1 block truncate text-xs font-medium leading-snug">{node.title || getNodeDefinition(node.type)?.title || "未命名节点"}</span>
                    </button>;
                })}
            </div> : <div className="pt-16 text-center text-sm opacity-40">{emptyLabel}</div> : treeRows.length ? <div className="space-y-1.5">
                {treeRows.map(({ node, depth, hasChildren }) => {
                    const Icon = NODE_TYPE_ICON[node.type] || FileText;
                    const resource = resources.get(node.id);
                    const isImage = resource?.kind === "image";
                    const preview = isImage || resource?.kind === "video" ? previewUrlFor(resource?.storageKey) : undefined;
                    const isChecked = checked.has(node.id);
                    const active = selectMode ? isChecked : selectedNodeIds.has(node.id);
                    return <div key={node.id} data-node-item className={cn("group relative flex items-center rounded-lg transition", depth && "ml-5", active ? "" : "hover:bg-black/5 dark:hover:bg-white/5")} style={active ? { background: theme.toolbar.activeBg } : undefined} onPointerEnter={(event) => { if (event.pointerType !== "touch" && !selectMode) { useCanvasSidePanelStore.setState({ previewAnchor: canvasPreviewAnchor(node.id, event.currentTarget) }); hoverNode(node.id); } }} onPointerLeave={() => hoverNode(null)}>
                        {depth ? <span className="pointer-events-none absolute -left-3 top-[calc(-50%-0.4rem)] h-[calc(100%+0.4rem)] w-3 rounded-bl-md border-b border-l opacity-45" style={{ borderColor: theme.node.stroke }} /> : null}
                        {node.type === CanvasNodeType.Group && hasChildren ? <button type="button" onClick={() => setCollapsedGroups((previous) => previous.has(node.id) ? new Set([...previous].filter((id) => id !== node.id)) : new Set(previous).add(node.id))} className="ml-1 grid size-6 shrink-0 place-items-center opacity-55 transition hover:opacity-100" aria-label={node.title}>
                            <ChevronRight className={cn("size-3.5 transition-transform", !collapsedGroups.has(node.id) && "rotate-90")} />
                        </button> : null}
                        <button type="button" onClick={(event) => { if (selectMode) toggleChecked(node.id); else if (nodeCanExpand(node) && event.target instanceof Element && event.target.closest("[data-node-thumbnail]")) expandNode(node); else activateNode(node); }} className={cn("flex min-w-0 flex-1 items-center gap-3 py-2 pr-2 text-left", node.type === CanvasNodeType.Group && hasChildren ? "pl-0" : "pl-2")} title={selectMode ? undefined : "定位到节点"}>
                            {selectMode ? <CheckMark checked={isChecked} /> : null}
                            <span data-node-thumbnail className={cn("grid size-10 shrink-0 place-items-center overflow-hidden rounded-md", !selectMode && nodeCanExpand(node) && "cursor-zoom-in")}>{preview && failedPreviews[node.id] !== preview ? <img src={preview} alt={node.title} onError={() => setFailedPreviews((value) => ({ ...value, [node.id]: preview }))} className="size-full object-cover" /> : <Icon className="size-5 opacity-60" />}</span>
                            <span className="min-w-0 flex-1 space-y-0.5"><span className="block truncate text-sm font-medium leading-snug">{node.title || getNodeDefinition(node.type)?.title || "未命名节点"}</span><span className="block truncate text-xs leading-snug opacity-50">{nodePreviewText(node)}</span></span>
                            {node.metadata?.status && node.metadata.status !== "idle" ? <span className="size-1.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[node.metadata.status] || "transparent" }} /> : null}
                        </button>
                        {selectMode || (!isImage && !nodeCanExpand(node)) ? null : <div className="flex shrink-0 flex-col items-center gap-0.5 pr-1.5"><button type="button" onClick={() => { if (nodeCanExpand(node)) { expandNode(node); return; } void ctx.commands.execute(nodePreviewImage, { nodeId: node.id }, { scope: ctx.scope }).catch((error) => { if (!ctx.signal.aborted && !(error instanceof PluginError && ["PLUGIN_INACTIVE", "PLUGIN_SCOPE_CLOSED", "PLUGIN_PROJECT_CHANGED"].includes(error.code))) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error); }); }} className="grid size-7 place-items-center rounded-md opacity-55 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10" aria-label="放大预览" title="放大预览"><Eye className="size-3.5" /></button></div>}
                    </div>;
                })}
            </div> : <div className="pt-16 text-center text-sm opacity-40">{emptyLabel}</div>}
        </div>
        {selectMode ? <div className="flex items-center gap-2 border-t px-3 py-2.5" style={{ borderColor: theme.toolbar.border }}>
            <button type="button" onClick={toggleVisible} disabled={!visibleIds.length} title="仅作用于当前列表显示的节点" className="rounded-md px-2 py-1 text-xs font-medium opacity-70 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10">{allChecked ? "取消全选" : "全选可见"}</button>
            <span className="text-xs opacity-45">{`已选 ${checkedCount}`}</span>
            <button type="button" onClick={() => void handleExport()} disabled={!checkedCount || exporting} className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/10" style={{ color: theme.node.text }}><Download className="size-3.5" />导出选中</button>
        </div> : null}
    </div>;
}

function CheckMark({ checked }: { checked: boolean }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    return <span className="grid size-4 shrink-0 place-items-center rounded border transition" style={{ borderColor: checked ? theme.toolbar.activeText : theme.node.stroke, background: checked ? theme.toolbar.activeText : "transparent" }}>{checked ? <Check className="size-3 text-white" /> : null}</span>;
}
