import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { ListEmpty } from "@workbench/components/ui/list-empty";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { SidePanelSearch } from "./search";
import { Image as ImageIcon, Music2, Plus, Trash2, Upload, Video } from "lucide-react";
import type { PluginCanvasSideTab } from "@infinite-canvas/plugin-sdk";
import { canvasInsertAsset } from "@infinite-canvas/plugin-sdk/builtin";
import { getPluginErrorMessage } from "@infinite-canvas/shared/plugins";
import { assetKindLabels } from "@workbench/constant/labels";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { assetCategories, assetCategory, assetDayKey, toCanvasAssetInput, type AssetCategory } from "@workbench/lib/asset-utils";
import { runPluginCallback } from "@workbench/lib/plugins/runtime";
import { saveMediaAsset } from "@workbench/services/asset-upload";
import { getImagePreviewRevision, loadImagePreview, previewUrlFor, subscribeImagePreviews } from "@workbench/services/image-storage";
import { useAssetStore, type Asset } from "@workbench/stores/use-asset-store";
import { useCanvasSidePanelStore } from "@workbench/stores/use-canvas-side-panel-store";
import { useMediaPreviewSource } from "../canvas-hover-preview";
import { flushAssetWrites } from "@workbench/stores/use-asset-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { allAssetsFolderId, assetInFolder, folderPath } from "@workbench/lib/asset-folders";
import { defaultAssetFolderId } from "@infinite-canvas/shared/sync-records";
import { readVideoDetails } from "@workbench/services/file-storage";

const videoTypes: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", ogv: "video/ogg" };

export function CanvasAssetsTab({ ctx, view }: ComponentProps<PluginCanvasSideTab["Content"]>) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const assets = useAssetStore((state) => state.assets);
    const folders = useAssetStore((state) => state.folders);
    const removeAsset = useAssetStore((state) => state.removeAsset);
    const [keyword, setKeyword] = useState("");
    const [folderId, setFolderId] = useState(allAssetsFolderId);
    const [category, setCategory] = useState<AssetCategory>("generated");
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const query = keyword.trim().toLowerCase();
    const browsingFolder = folderId !== allAssetsFolderId;
    const fileSource = browsingFolder || category === "saved" ? "保存" : category === "uploaded" ? "上传" : null;
    useEffect(() => () => useCanvasSidePanelStore.setState({ assetLightboxId: null }), []);
    const fileAction = fileSource === "保存" ? "添加" : "上传";
    const FileActionIcon = fileSource === "保存" ? Plus : Upload;
    const folderOptions = useMemo(() => [...folders].sort((a, b) => a.name.localeCompare(b.name, "zh-CN")), [folders]);
    useEffect(() => {
        if (folderId !== allAssetsFolderId && !folders.some((folder) => folder.id === folderId)) setFolderId(allAssetsFolderId);
    }, [folderId, folders]);
    const groups = useMemo(() => {
        const rows = assets
            .filter((asset) => assetInFolder(asset, folders, folderId)
                && (browsingFolder || assetCategory(asset) === category)
                && (!query || asset.title.toLowerCase().includes(query)))
            .map((asset) => ({ asset, time: Date.parse(asset.createdAt) }))
            .sort((a, b) => (Number.isFinite(b.time) ? b.time : -Infinity) - (Number.isFinite(a.time) ? a.time : -Infinity));
        const result = new Map<string, Asset[]>();
        for (const { asset, time } of rows) {
            const day = assetDayKey(time);
            const group = result.get(day);
            if (group) group.push(asset);
            else result.set(day, [asset]);
        }
        return [...result];
    }, [assets, folders, folderId, browsingFolder, category, query]);
    const handleFiles = async (fileList: FileList | null) => {
        const files = Array.from(fileList || []);
        if (!fileSource || !files.length || ctx.signal.aborted) return;
        setUploading(true);
        const notice = toast.loading("正在添加资产…", { className: "workbench-message", duration: Infinity });
        try {
            const added = await runPluginCallback(ctx, "builtin:assets", "upload", async () => {
                let count = 0;
                for (const file of files) {
                    ctx.signal.throwIfAborted();
                    const ext = file.name.split(".").pop()?.toLowerCase() || "";
                    const mime = videoTypes[ext] || file.type;
                    const kind = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : null;
                    if (!kind) continue;
                    await saveMediaAsset(mime === file.type ? file : file.slice(0, file.size, mime), kind, { title: file.name || assetKindLabels[kind], source: fileSource, folderId: browsingFolder ? folderId : defaultAssetFolderId }, ctx.signal);
                    count += 1;
                }
                if (count) await flushAssetWrites();
                return count;
            });
            if (ctx.signal.aborted) return;
            if (added) {
                setKeyword("");
                toast.success(`已添加 ${added} 个资产`, workbenchMessageOptions.success);
            }
            else toast.warning("仅支持图片、视频或音频文件", workbenchMessageOptions.warning);
        } catch (error) {
            if (!ctx.signal.aborted) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error);
        } finally {
            toast.dismiss(notice);
            if (!ctx.signal.aborted) {
                setUploading(false);
                if (fileInputRef.current) fileInputRef.current.value = "";
            }
        }
    };
    const insertAsset = async (asset: Asset) => {
        if (ctx.signal.aborted) return;
        try { await ctx.commands.execute(canvasInsertAsset, { asset: toCanvasAssetInput(asset), position: view.getCenter() }, { scope: ctx.scope }); }
        catch (error) { if (!ctx.signal.aborted) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error); }
    };

    return <div className="flex h-full min-h-0 flex-col" data-canvas-asset-library>
        <div className="mx-3 mb-2 flex shrink-0 items-center justify-between gap-2 text-[11px]" style={{ color: theme.node.muted }}>
            <Select value={folderId} onValueChange={(value) => { setFolderId(value); setKeyword(""); }}>
                <SelectTrigger size="sm" aria-label="资产文件夹"
                    className="h-7! min-w-0 max-w-[70%] gap-1.5 rounded-md! px-2 text-xs shadow-none dark:bg-transparent"
                    style={{ borderColor: theme.node.stroke }}>
                    <SelectValue className="block! min-w-0 truncate" />
                </SelectTrigger>
                <SelectContent align="start" position="popper" className="z-[1000]" data-canvas-shortcuts-ignore
                    style={{ background: theme.toolbar.panel, color: theme.node.text, borderColor: theme.toolbar.border }}>
                    <SelectItem value={allAssetsFolderId}>文件夹外</SelectItem>
                    {folderOptions.map((folder) => <SelectItem key={folder.id} value={folder.id}>{folderPath(folders, folder.id).map((item) => item.name).join(" / ")}</SelectItem>)}
                </SelectContent>
            </Select>
            <span className="shrink-0">最新优先</span>
        </div>
        {!browsingFolder ? <div role="group" aria-label="资产来源" className="mx-3 mb-2 flex shrink-0 items-center gap-1 overflow-x-auto rounded-lg p-0.5" style={{ background: theme.canvas.background }}>
            {assetCategories.map(({ id, label }) => <button key={id} type="button" aria-pressed={category === id}
                className="min-h-7 flex-1 shrink-0 whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium transition hover:opacity-100"
                style={category === id ? { background: theme.toolbar.activeBg, color: theme.node.text } : { color: theme.node.muted }}
                onClick={() => setCategory(id)}>{label}</button>)}
        </div> : null}
        <div className="flex shrink-0 items-center gap-2 px-3 pb-2">
            <SidePanelSearch placeholder="搜索资产" value={keyword} onChange={setKeyword} />
            {fileSource && <>
                <button type="button" disabled={uploading} title={browsingFolder ? "添加本地文件到当前文件夹" : fileSource === "保存" ? "添加本地文件到我保存的" : "上传本地文件"} onClick={() => { if (!ctx.signal.aborted) fileInputRef.current?.click(); }} className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10" style={{ color: theme.node.text }}><FileActionIcon className="size-3.5" aria-hidden="true" />{fileAction}</button>
                <input ref={fileInputRef} type="file" accept="image/*,video/*,audio/*,.mp4,.m4v,.mov,.webm,.ogv" multiple className="hidden" onChange={(event) => void handleFiles(event.target.files)} />
            </>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {groups.map(([day, entries]) => <section key={day} data-asset-day={day} className="mb-3">
                <h3 className="mb-1.5 px-0.5 text-[11px] font-medium tabular-nums" style={{ color: theme.node.muted }}>{day}</h3>
                <div data-asset-grid className="grid grid-cols-2 gap-2">{entries.map((asset) => <AssetCard key={asset.id} asset={asset} onInsert={() => void insertAsset(asset)} onRemove={() => {
                    if (ctx.signal.aborted) return;
                    removeAsset(asset.id);
                    toast.success("资产已移除", workbenchMessageOptions.success);
                }} />)}</div>
            </section>)}
            {!groups.length ? <ListEmpty text={query ? "没有找到资产" : browsingFolder ? "这个文件夹还没有资产" : "这个分类暂无资产"} className="pt-16" /> : null}
        </div>
    </div>;
}

function AssetCard({ asset, onInsert, onRemove }: { asset: Asset; onInsert: () => void; onRemove: () => void }) {
    const [confirming, setConfirming] = useState(false);
    const [hovering, setHovering] = useState(false);
    const lightboxOpen = useCanvasSidePanelStore((state) => state.assetLightboxId !== null);
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    return <div title={asset.kind === "image" ? undefined : asset.title} data-thumbnail-hover={asset.kind === "image" ? "" : undefined}
        onPointerEnter={asset.kind === "video" ? (event) => { if (event.pointerType === "mouse" || event.pointerType === "pen") setHovering(true); } : undefined}
        onPointerLeave={() => setHovering(false)}
        className="group relative aspect-[3/4] w-full overflow-hidden rounded-[6px] border"
        style={{ borderColor: theme.node.stroke, background: theme.node.panel }}>
        <AssetCover asset={asset} playing={hovering && !lightboxOpen} />
        {(asset.kind === "image" || asset.kind === "video") && <button type="button" className="absolute inset-0 cursor-zoom-in rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/90"
            aria-label={(asset.kind === "video" ? "放大视频：" : "放大图片：") + asset.title} onClick={() => { setHovering(false); useCanvasSidePanelStore.setState({ assetLightboxId: asset.id }); }} />}
        <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-between opacity-0 [&_button]:pointer-events-auto transition duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            <Popover open={confirming} onOpenChange={setConfirming}>
                <PopoverTrigger asChild>
                <button type="button" className="grid size-8 place-items-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur transition hover:bg-white hover:text-red-500 dark:bg-black/60 dark:text-stone-100 dark:hover:bg-black/80 dark:hover:text-red-400" aria-label="移除资产"><Trash2 className="size-4" /></button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" role="alertdialog" aria-label="移除该资产？" data-canvas-shortcuts-ignore className="workbench-dialog generation-workspace-controls z-[1000] w-auto p-3" style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}>
                    <p className="font-semibold">移除该资产？</p>
                    <div className="mt-2 flex justify-end gap-2">
                        <Button variant="outline" size="xs" onClick={() => setConfirming(false)}>取消</Button>
                        <Button variant="destructive" size="xs" onClick={() => { onRemove(); setConfirming(false); }}>移除</Button>
                    </div>
                </PopoverContent>
            </Popover>
            <button type="button" onClick={onInsert} className="grid size-8 place-items-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur transition hover:bg-white hover:text-stone-900 dark:bg-black/60 dark:text-stone-100 dark:hover:bg-black/80" aria-label="插入画布"><Plus className="size-4" /></button>
        </div>
    </div>;
}

function AssetCover({ asset, playing }: { asset: Asset; playing: boolean }) {
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const ref = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState<string[]>([]);
    const [videoPoster, setVideoPoster] = useState<string>();
    const [measuredDuration, setMeasuredDuration] = useState<number>();
    const duration = typeof asset.metadata?.durationMs === "number" ? asset.metadata.durationMs : undefined;
    const storageKey = asset.kind === "image" || asset.kind === "video" ? asset.data.storageKey : undefined;
    const videoUrl = asset.kind === "video" ? asset.data.url : undefined;
    useEffect(() => {
        setVideoPoster(undefined);
        setMeasuredDuration(undefined);
        if ((!storageKey && !videoUrl) || !ref.current) return;
        const controller = new AbortController();
        let posterUrl: string | undefined;
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            if (asset.kind === "video") {
                void (async () => {
                    const signal = controller.signal;
                    const cached = storageKey && await loadImagePreview(storageKey);
                    if (signal.aborted || (cached && duration !== undefined)) return;
                    const details = await readVideoDetails(storageKey, videoUrl, signal).catch(() => videoUrl && storageKey && !signal.aborted ? readVideoDetails(undefined, videoUrl, signal) : undefined);
                    if (!details || signal.aborted) return;
                    setMeasuredDuration(details.durationMs);
                    const { poster } = details;
                    if (!poster || cached) return;
                    posterUrl = URL.createObjectURL(poster);
                    setVideoPoster(posterUrl);
                })().catch(() => {});
            } else if (storageKey) void loadImagePreview(storageKey);
        }, { rootMargin: "160px" });
        observer.observe(ref.current);
        return () => { observer.disconnect(); controller.abort(); if (posterUrl) URL.revokeObjectURL(posterUrl); };
    }, [asset.kind, storageKey, videoUrl, duration]);
    if (asset.kind === "text") return <div className="size-full overflow-hidden whitespace-pre-wrap break-words p-2.5 text-[11px] leading-snug opacity-80">{asset.data.content}</div>;
    const Icon = asset.kind === "video" ? Video : asset.kind === "audio" ? Music2 : ImageIcon;
    const preview = [previewUrlFor(storageKey), videoPoster, asset.coverUrl, asset.kind === "image" && asset.data.dataUrl].find((src): src is string => typeof src === "string" && !!src && !failed.includes(src));
    const videoDuration = duration ?? measuredDuration;
    return <div ref={ref} className="relative size-full">
        {asset.kind === "video" && typeof videoDuration === "number" && Number.isFinite(videoDuration) && <span data-asset-duration className="pointer-events-none absolute left-1.5 top-1.5 z-10 rounded bg-black/75 px-1.5 py-0.5 text-[10px] tabular-nums text-white">{(videoDuration / 1000).toFixed(1)}s</span>}
        {preview ? <img src={preview} alt={asset.title} loading="lazy"
            onError={() => setFailed((items) => [...items, preview])}
            data-thumbnail-image className="absolute inset-0 size-full object-cover" />
            : <div className="absolute inset-0 grid place-items-center"><span className="flex min-w-0 max-w-full flex-col items-center gap-1 px-2 opacity-60"><Icon className="size-6" /><span className="max-w-full truncate text-[10px]">{asset.title}</span></span></div>}
        {asset.kind === "video" && playing && <AssetInlineVideo storageKey={storageKey} url={videoUrl} />}
    </div>;
}

function AssetInlineVideo({ storageKey, url }: { storageKey?: string; url?: string }) {
    const { src, failed, setFailed } = useMediaPreviewSource(storageKey, url, true);
    const [playing, setPlaying] = useState(false);
    return src && !failed ? <video data-asset-inline-video src={src} muted autoPlay loop playsInline aria-hidden="true"
        onPlaying={() => setPlaying(true)} onError={setFailed}
        className={"pointer-events-none absolute inset-0 size-full object-cover" + (playing ? "" : " opacity-0")} /> : null;
}
