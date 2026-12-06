import { CircleAlert, FileText, Image as ImageIcon, Music2, Puzzle, Video, X, AtSign, Upload, Play, Pause, LoaderCircle } from "lucide-react";
import { HoverCard } from "radix-ui";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { canvasThemes } from "@workbench/lib/canvas-theme";
import { MediaPlayer } from "@workbench/components/media-player";
import { readNodeResource, useNodeRegistryVersion } from "@workbench/lib/canvas/node-registry";
import { getGroupResourceNodes, type CanvasResourceReference } from "@workbench/lib/canvas/canvas-resource-references";
import { getImagePreviewRevision, loadImagePreview, previewUrlFor, subscribeImagePreviews } from "@workbench/services/image-storage";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";
import type { ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { getPluginErrorMessage, pluginErrorMessages } from "@infinite-canvas/shared/plugins";
import type { ScopeBinding } from "@infinite-canvas/plugin-sdk/runtime";
import { hostActions } from "@workbench/lib/canvas/host-actions";
import { readMediaBlob } from "@workbench/services/file-storage";
import { network } from "@workbench/services/network/runtime";

type PreviewPlaybackStatus = "paused" | "loading" | "playing";

export function CanvasNodeReferenceBar({ nodeId, scope, nodes, connectedNodes, orderedReferences, suggestedReferenceId, onDisconnect, headerAction }: { nodeId: string; scope: ScopeBinding; nodes: readonly ReadonlyCanvasNode[]; connectedNodes: readonly ReadonlyCanvasNode[]; orderedReferences: readonly CanvasResourceReference[]; suggestedReferenceId?: string; onDisconnect?: (fromNodeId: string, toNodeId: string) => Promise<void>; onStartSelection?: (nodeId: string) => void; headerAction?: ReactNode }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    useNodeRegistryVersion((state) => state.version);
    const [removing, setRemoving] = useState<Set<string>>(() => new Set());
    useEffect(() => { setRemoving(new Set()); }, [nodeId]);
    useEffect(() => {
        const connected = new Set(connectedNodes.map((node) => node.id));
        setRemoving((previous) => {
            const next = new Set([...previous].filter((id) => connected.has(id)));
            return next.size === previous.size ? previous : next;
        });
    }, [connectedNodes]);
    const references = connectedNodes.filter((node) => !removing.has(node.id)).flatMap((sourceNode) => (sourceNode.type === CanvasNodeType.Group ? getGroupResourceNodes(sourceNode.id, nodes, "render", scope) : [sourceNode]).map((node) => ({ node, sourceNodeId: sourceNode.id })));
    const orderByNode = new Map(orderedReferences.map(({ nodeId, order }) => [nodeId, order]));
    const orderOf = (id: string) => orderByNode.get(id) ?? Infinity;
    references.sort((a, b) => orderOf(a.node.id) - orderOf(b.node.id));
    const removeReference = (sourceNodeId: string) => {
        if (!onDisconnect || removing.has(sourceNodeId)) return;
        setRemoving((previous) => new Set(previous).add(sourceNodeId));
        void onDisconnect(sourceNodeId, nodeId).catch(() => setRemoving((previous) => {
            const next = new Set(previous);
            next.delete(sourceNodeId);
            return next;
        }));
    };
    return (
        <div className="mb-2">
            <div className="mb-2 flex items-center justify-between gap-2">
                <button type="button" title="上传参考图片或视频" className="flex h-9 shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs hover:brightness-125" style={{ borderColor: theme.toolbar.border, color: theme.node.text }} onClick={() => { void hostActions.canvasOpenMediaPicker({ referenceNodeId: nodeId }, scope.signal).catch((error) => { if (!scope.signal.aborted) toast.error(getPluginErrorMessage(error), workbenchMessageOptions.error); }); }}><Upload className="size-3" />上传</button>
                {headerAction}
            </div>
            {references.length > 0 && <div className="thin-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto pb-1">
                {references.map(({ node, sourceNodeId }) => <ReferenceItem key={`${sourceNodeId}:${node.id}`} node={node} scope={scope} order={orderByNode.get(node.id)} suggested={node.id === suggestedReferenceId} onRemove={() => removeReference(sourceNodeId)} />)}
            </div>}
        </div>
    );
}

function ReferenceItem({ node, scope, order, suggested, onRemove }: { node: ReadonlyCanvasNode; scope: ScopeBinding; order?: number; suggested: boolean; onRemove: () => void }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const resource = readNodeResource(node, "render", scope);
    const thumbnail = resource?.kind === "image" || resource?.kind === "video" ? previewUrlFor(resource.storageKey) : undefined;
    const [videoSource, setVideoSource] = useState<string>();
    const [videoLoadError, setVideoLoadError] = useState<string>();
    const [failed, setFailed] = useState<string>();
    const trigger = useRef<HTMLDivElement>(null);
    const [popover, setPopover] = useState<AbortController | null>(null);
    const [previewPlaying, setPreviewPlaying] = useState(false);
    const [previewStatus, setPreviewStatus] = useState<PreviewPlaybackStatus>("paused");
    useEffect(() => { if (resource?.kind === "image" || resource?.kind === "video") void loadImagePreview(resource.storageKey); }, [resource?.kind, resource?.storageKey]);
    const videoKey = resource?.kind === "video" ? resource.storageKey : undefined;
    const videoUrl = resource?.kind === "video" ? resource.url : undefined;
    const videoSignal = resource?.kind === "video" ? resource.signal : undefined;
    useEffect(() => {
        setVideoSource(undefined);
        setVideoLoadError(undefined);
        setPreviewPlaying(false);
        setPreviewStatus("paused");
        if (!videoKey && !videoUrl) return;
        const controller = new AbortController();
        const signal = videoSignal ? AbortSignal.any([controller.signal, videoSignal, scope.signal]) : AbortSignal.any([controller.signal, scope.signal]);
        let objectUrl: string | undefined;
        void (async () => {
            try {
                const source = videoKey ? (objectUrl = URL.createObjectURL(await readMediaBlob(videoKey, videoUrl, { signal }))) : network.url(videoUrl!);
                if (signal.aborted) { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = undefined; return; }
                setVideoSource(source);
            } catch (error) {
                if (!signal.aborted) {
                    console.error("[canvas] video reference preview", error);
                    setVideoLoadError("无法读取视频文件");
                    setPreviewPlaying(false);
                    setPreviewStatus("paused");
                }
            }
        })();
        return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
    }, [videoKey, videoUrl, videoSignal, scope.signal]);
    useEffect(() => () => popover?.abort(), [popover]);
    const togglePreviewPlayback = () => {
        if (videoLoadError) {
            toast.error(videoLoadError, workbenchMessageOptions.error);
            return;
        }
        if (!popover) setPopover(new AbortController());
        setPreviewStatus(previewPlaying ? "paused" : "loading");
        setPreviewPlaying((playing) => !playing);
    };
    const Icon = resource?.kind === "image" ? ImageIcon : resource?.kind === "video" ? Video : resource?.kind === "audio" ? Music2 : resource?.kind === "text" ? FileText : Puzzle;
    return (
        <HoverCard.Root openDelay={150} closeDelay={100} open={Boolean(popover)} onOpenChange={(open) => {
            if (open) { if (!popover) setPopover(new AbortController()); }
            else { popover?.abort(); setPopover(null); setPreviewPlaying(false); setPreviewStatus("paused"); }
        }}>
            <HoverCard.Trigger asChild><div ref={trigger} tabIndex={0} aria-label={videoLoadError || (resource?.kind === "video" ? `${previewPlaying ? "暂停" : "播放"}${node.title}` : node.title)} title={videoLoadError} onKeyDown={(event) => { if (event.target !== event.currentTarget || resource?.kind !== "video" || !["Enter", " "].includes(event.key)) return; event.preventDefault(); event.stopPropagation(); togglePreviewPlayback(); }} onClick={(event) => { if (resource?.kind !== "video") return; event.stopPropagation(); togglePreviewPlayback(); }} onDoubleClick={() => window.dispatchEvent(new CustomEvent("canvas-insert-reference", { detail: node.id }))} className="group relative grid size-16 shrink-0 place-items-center rounded-md border" style={{ background: theme.toolbar.activeBg, borderColor: theme.toolbar.border }}>
                <span className="grid size-full place-items-center overflow-hidden rounded-[inherit]">
                    {thumbnail && thumbnail !== failed ? <img src={thumbnail} alt="" onError={() => setFailed(thumbnail)} className="size-full object-cover" /> : resource?.kind === "video" && videoSource && !videoLoadError ? <video src={videoSource} muted playsInline preload="metadata" onLoadedMetadata={(event) => { event.currentTarget.currentTime = 0.01; }} onError={() => { setVideoLoadError(pluginErrorMessages.PLUGIN_VIDEO_UNPLAYABLE); setPreviewPlaying(false); setPreviewStatus("paused"); }} className="pointer-events-none size-full object-cover" /> : resource?.kind === "video" ? null : <Icon className="size-4 opacity-65" />}
                </span>
                {suggested && <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] border-2" style={{ borderColor: theme.node.text }} />}
                {order !== undefined && <span className="pointer-events-none absolute left-0.5 top-0.5 grid min-w-4 place-items-center rounded px-0.5 text-[10px] font-semibold leading-4 tabular-nums" style={{ background: suggested ? theme.node.text : theme.toolbar.panel, color: suggested ? theme.toolbar.panel : theme.node.text }}>{order}</span>}
                {resource?.kind === "video" && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="grid size-6 place-items-center rounded-full bg-black/55 text-white">{videoLoadError ? <CircleAlert className="size-3.5" /> : previewPlaying && previewStatus === "playing" ? <Pause className="size-3" fill="currentColor" /> : previewPlaying ? <LoaderCircle className="size-3 animate-spin" /> : <Play className="size-3" fill="currentColor" />}</span></span>}
                <button type="button" className="absolute bottom-0 right-0 grid size-5 place-items-center rounded-full border opacity-0 group-hover:opacity-100 focus-visible:opacity-100" style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border }} aria-label="插入提示词" title="插入提示词" onMouseDown={(event) => event.preventDefault()} onClick={(event) => { event.stopPropagation(); window.dispatchEvent(new CustomEvent("canvas-insert-reference", { detail: node.id })); }}><AtSign className="size-3" /></button>
                <button type="button" className="absolute right-0 top-0 grid size-5 place-items-center rounded-full border opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100" style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border }} aria-label="断开参考连接" title="断开参考连接" onMouseDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onRemove(); }}><X className="size-3" /></button>
            </div></HoverCard.Trigger>
            <HoverCard.Portal container={trigger.current?.closest<HTMLElement>('[role="dialog"]')}>
                <HoverCard.Content side="top" align="start" sideOffset={3} collisionPadding={8} data-canvas-shortcuts-ignore data-canvas-no-zoom
                    className="workbench-dialog pointer-events-auto z-[1200] max-w-[calc(100vw-16px)] rounded-xl border bg-(--workbench-elevated-panel) p-1 text-(--workbench-elevated-text)" style={{ borderColor: theme.toolbar.border }}>
                    {popover && (videoLoadError
                        ? <div className="max-w-48 px-2 py-1 text-xs">{videoLoadError}</div>
                        : <ReferencePreview node={node} resource={resource} scope={scope} signal={popover.signal} videoSource={videoSource} videoPoster={thumbnail} videoPlaying={previewPlaying} onVideoStatusChange={setPreviewStatus} onVideoRequestChange={setPreviewPlaying} />)}
                </HoverCard.Content>
            </HoverCard.Portal>
        </HoverCard.Root>
    );
}

function ReferencePreview({ node, resource, scope, signal, videoSource, videoPoster, videoPlaying, onVideoStatusChange, onVideoRequestChange }: { node: ReadonlyCanvasNode; resource: ReturnType<typeof readNodeResource>; scope: ScopeBinding; signal: AbortSignal; videoSource?: string; videoPoster?: string; videoPlaying: boolean; onVideoStatusChange: (status: PreviewPlaybackStatus) => void; onVideoRequestChange: (playing: boolean) => void }) {
    const [failed, setFailed] = useState<string>();
    const resourceSignal = resource?.signal;
    const playbackSignal = useMemo(() => resourceSignal ? AbortSignal.any([resourceSignal, scope.signal, signal]) : signal, [resourceSignal, scope.signal, signal]);
    const preview = resource?.kind === "image" ? previewUrlFor(resource.storageKey) : undefined;
    if (resource?.kind === "image") return <div>
        {preview && preview !== failed ? <img src={preview} alt={node.title} onError={() => setFailed(preview)} className="block max-h-44 max-w-36 rounded-lg object-contain" /> : <div className="grid h-32 w-28 place-items-center"><ImageIcon className="size-6 opacity-50" /></div>}
    </div>;
    if (resource?.kind === "video") return <ReferenceVideoPreview src={videoSource} poster={videoPoster} width={node.width} height={node.height} playing={videoPlaying} onStatusChange={onVideoStatusChange} onRequestChange={onVideoRequestChange} />;
    if (resource?.kind === "audio" && (resource.storageKey || resource.url)) return <MediaPlayer source={{ kind: "audio", storageKey: resource.storageKey, url: resource.url, signal: playbackSignal }} className="w-72" />;
    return <div className="max-h-52 w-72 overflow-auto whitespace-pre-wrap text-sm">{resource?.text || node.title || "暂无内容"}</div>;
}

function ReferenceVideoPreview({ src, poster, width, height, playing, onStatusChange, onRequestChange }: { src?: string; poster?: string; width: number; height: number; playing: boolean; onStatusChange: (status: PreviewPlaybackStatus) => void; onRequestChange: (playing: boolean) => void }) {
    const video = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        const element = video.current;
        if (!element) return;
        let active = true;
        if (playing && src) {
            onStatusChange("loading");
            void element.play().catch((error) => {
                if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
                onStatusChange("paused");
                onRequestChange(false);
                toast.error("视频暂时无法播放，请重试。", workbenchMessageOptions.error);
            });
        } else element.pause();
        return () => { active = false; };
    }, [playing, src, onStatusChange, onRequestChange]);
    const aspect = width > 0 && height > 0 ? width / height : 16 / 9;
    return <div className="relative overflow-hidden rounded-lg bg-[#1a1a1a]" style={{ width: Math.min(144, 176 * aspect), aspectRatio: String(aspect) }}>
        <video ref={video} src={src} poster={poster} muted playsInline loop preload="metadata" onLoadedMetadata={(event) => { if (!playing) event.currentTarget.currentTime = 0.01; }} onPlaying={() => onStatusChange("playing")} onPause={() => onStatusChange("paused")} onWaiting={() => onStatusChange("loading")} onEnded={() => { onStatusChange("paused"); onRequestChange(false); }} onError={() => { onStatusChange("paused"); onRequestChange(false); }} className="block size-full object-cover" />
    </div>;
}
