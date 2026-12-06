import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Image as ImageIcon, Maximize2, Video } from "lucide-react";
import type { ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { hasNodeMedia } from "@workbench/lib/media-source";
import { readMediaBlob } from "@workbench/services/file-storage";
import { getImagePreviewRevision, loadImagePreview, previewUrlFor, readImageBlob, subscribeImagePreviews } from "@workbench/services/image-storage";
import { network } from "@workbench/services/network/runtime";
import { CANVAS_PREVIEW_LEAVE_MS, useCanvasSidePanelStore } from "@workbench/stores/use-canvas-side-panel-store";
import { Dialog } from "radix-ui";
import { useAssetStore, type Asset } from "@workbench/stores/use-asset-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";

type PreviewMedia = { id: string; video: boolean; title?: string; storageKey?: string; url?: string; cover?: string; createdAt?: string; width: number; height: number; anchorY?: number };
type PreviewSize = { width: number; height: number };

function assetPreview(asset: Asset | undefined): PreviewMedia | null {
    if (!asset || (asset.kind !== "image" && asset.kind !== "video")) return null;
    return { id: asset.id, video: asset.kind === "video", title: asset.title, storageKey: asset.data.storageKey, url: asset.kind === "video" ? asset.data.url : asset.data.dataUrl, cover: asset.coverUrl, createdAt: asset.createdAt, width: asset.data.width, height: asset.data.height };
}

function nodePreview(node: ReadonlyCanvasNode | null): PreviewMedia | null {
    if (!node || (node.type !== CanvasNodeType.Image && node.type !== CanvasNodeType.Video) || !hasNodeMedia(node)) return null;
    const { storageKey, content, createdAt, naturalWidth, naturalHeight } = node.metadata ?? {};
    return { id: node.id, video: node.type === CanvasNodeType.Video, title: node.title, storageKey, url: content, createdAt: typeof createdAt === "string" ? createdAt : undefined, width: naturalWidth || node.width, height: naturalHeight || node.height };
}

export function CanvasHoverPreview({ node, size }: { node: ReadonlyCanvasNode | null; size: PreviewSize }) {
    const panelOpen = useCanvasSidePanelStore((state) => state.panelOpen);
    const tab = useCanvasSidePanelStore((state) => state.selectedTab);
    const assetId = useCanvasSidePanelStore((state) => state.assetLightboxId);
    const asset = useAssetStore((state) => assetId ? state.assets.find((item) => item.id === assetId) : undefined);
    const requestedNode = useCanvasSidePanelStore((state) => state.nodeLightbox);
    const anchor = useCanvasSidePanelStore((state) => state.previewAnchor);
    const requested = useMemo(() => {
        if (!panelOpen) return null;
        if (tab === "builtin:assets") return assetPreview(asset);
        return tab === "builtin:canvas" ? nodePreview(requestedNode) : null;
    }, [panelOpen, tab, asset, requestedNode]);
    const active = useMemo<PreviewMedia | null>(() => {
        if (!panelOpen) return null;
        const media = tab === "builtin:canvas" ? nodePreview(node) : null;
        return media && anchor?.id === media.id ? { ...media, anchorY: anchor.y } : media;
    }, [node, panelOpen, tab, anchor]);
    return <HoverMediaPreview key={tab} active={active} requested={requested} panelOpen={panelOpen} size={size} />;
}

function HoverMediaPreview({ active, requested, panelOpen, size }: { active: PreviewMedia | null; requested: PreviewMedia | null; panelOpen: boolean; size: PreviewSize }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const [retained, setRetained] = useState<PreviewMedia | null>(null);
    const [pointerInside, setPointerInside] = useState(false);
    const [hoverExpanded, setExpanded] = useState<PreviewMedia | null>(null);
    const expanded = requested ?? hoverExpanded;
    const closeExpanded = () => {
        setExpanded(null);
        if (requested) useCanvasSidePanelStore.setState({ nodeLightbox: null, assetLightboxId: null });
    };
    const [posterErrors, setPosterErrors] = useState<{ nodeId: string; urls: string[] }>();
    useEffect(() => {
        if (!panelOpen) { setRetained(null); setPointerInside(false); return; }
        if (active) { setRetained(active); return; }
        if (pointerInside || !retained) return;
        const timeout = window.setTimeout(() => setRetained(null), CANVAS_PREVIEW_LEAVE_MS);
        return () => window.clearTimeout(timeout);
    }, [active, panelOpen, pointerInside, retained]);
    const media = panelOpen ? active ?? retained : null;
    return <>
        {media && !expanded && size.width >= 68 && size.height >= 120 ? renderCard(media) : null}
        {expanded && <Dialog.Root open onOpenChange={(open) => { if (!open) closeExpanded(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[1000] bg-black/65" />
                <Dialog.Content data-node-media-lightbox data-canvas-shortcuts-ignore aria-describedby={undefined}
                    className="fixed inset-0 z-[1001] grid place-items-center outline-none"
                    onClick={(event) => { if (event.target === event.currentTarget) closeExpanded(); }}
                    onEscapeKeyDown={(event) => event.stopPropagation()}>
                    <Dialog.Title className="sr-only">{expanded.title || (expanded.video ? "视频预览" : "图片预览")}</Dialog.Title>
                    <ExpandedMedia key={expanded.id} media={expanded} />
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>}
    </>;

    function renderCard(media: PreviewMedia) {
        const { video, storageKey, url, cover, createdAt } = media;
        const original = url && !video ? network.url(url) : undefined;
        const cached = previewUrlFor(storageKey);
        const failed = posterErrors?.nodeId === media.id ? posterErrors.urls : [];
        const poster = [cached, cover, original].find((url): url is string => Boolean(url && !failed.includes(url)));
        const type = video ? "视频" : "图片";
        const title = media.title || type;
        const timestamp = typeof createdAt === "string" ? Date.parse(createdAt) : NaN;
        const date = Number.isFinite(timestamp) ? new Intl.DateTimeFormat("sv-SE").format(timestamp) : "";
        const KindIcon = video ? Video : ImageIcon;
        const width = Math.min(244, size.width - 16);
        const height = Math.min(180, Math.round((width - 4) * 0.75), size.height - 112);
        const top = Math.max(8, Math.min(size.height - height - 65, (media.anchorY ?? 48) - height / 2 - 24));
        return (
            <div data-canvas-hover-preview className="group absolute left-2 z-[80] overflow-hidden rounded-xl border p-0.5 shadow-lg" data-canvas-shortcuts-ignore
                onPointerEnter={() => setPointerInside(true)} onPointerLeave={() => { setPointerInside(false); if (!active) setRetained(null); }}
                style={{ width, top, background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}>
                <div className="overflow-hidden rounded-[9px] bg-black text-white" style={{ height }}>
                    {video ? <HoverVideo key={media.id} storageKey={storageKey} url={url} poster={poster || undefined} />
                        : poster ? <img src={poster} alt={title} className="size-full object-contain" onError={() => setPosterErrors((prior) => ({ nodeId: media.id, urls: prior?.nodeId === media.id ? [...prior.urls, poster] : [poster] }))} />
                        : <HoverImage key={media.id} media={media} />}
                </div>
                <div className="px-2.5 py-2">
                    <div data-preview-title className="truncate text-[13px] font-medium leading-5">{title}</div>
                    <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs leading-4" style={{ color: theme.node.muted }}>
                        <KindIcon aria-hidden className="size-3 shrink-0" />
                        <span>{type}{date ? " · " + date : ""}</span>
                    </div>
                </div>
                <button type="button" className="absolute inset-0 cursor-zoom-in rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/90"
                    aria-label={"放大预览：" + title} onClick={() => { setPointerInside(false); setRetained(null); setExpanded(media); }}>
                    <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-black/65 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><Maximize2 aria-hidden className="size-4" /></span>
                </button>
            </div>
        );
    }
}

function HoverImage({ media }: { media: PreviewMedia }) {
    const { src, failed, setFailed } = useMediaPreviewSource(media.storageKey, media.url, false);
    return src && !failed ? <img src={src} alt={media.title || "图片预览"} className="size-full object-contain" onError={setFailed} /> : <PreviewPlaceholder video={false} message={failed ? "暂无预览" : "正在加载预览…"} />;
}

function ExpandedMedia({ media }: { media: PreviewMedia }) {
    const { video, storageKey, url } = media;
    const { src, failed, setFailed } = useMediaPreviewSource(storageKey, url, video);
    const ratio = media.width > 0 && media.height > 0 ? media.width / media.height : 1;
    return <div data-expanded-node-preview className="grid place-items-center text-white"
        style={{ aspectRatio: ratio, width: "min(1080px, calc(100vw - 32px), calc(86dvh * " + ratio + "))" }}>
        {src && !failed ? video ? <video src={src} controls muted autoPlay playsInline className="size-full object-contain" onError={setFailed} />
            : <img src={src} alt={media.title || "图片预览"} className="size-full object-contain" onError={setFailed} />
            : <PreviewPlaceholder video={video} message={failed ? "无法加载预览" : "正在加载预览…"} />}
    </div>;
}

function PreviewPlaceholder({ video, message }: { video: boolean; message: string }) {
    const Icon = video ? Video : ImageIcon;
    return <div className="flex size-full flex-col items-center justify-center gap-2 opacity-50"><Icon className="size-8" /><span className="text-sm">{message}</span></div>;
}

export function useMediaPreviewSource(storageKey: string | undefined, url: string | undefined, video: boolean) {
    const [state, setState] = useState<{ src?: string; failed?: boolean }>({});
    useEffect(() => {
        setState({});
        const controller = new AbortController();
        let objectUrl: string | undefined;
        if (storageKey) void loadImagePreview(storageKey);
        void (async () => {
            if (storageKey) {
                try {
                    const blob = await (video ? readMediaBlob : readImageBlob)(storageKey, undefined, { signal: controller.signal });
                    if (controller.signal.aborted) return;
                    objectUrl = URL.createObjectURL(blob);
                    setState({ src: objectUrl });
                    return;
                } catch { if (controller.signal.aborted) return; }
            }
            setState(url ? { src: network.url(url) } : { failed: true });
        })();
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [storageKey, url, video]);
    return { ...state, setFailed: () => setState((current) => ({ ...current, failed: true })) };
}

function HoverVideo({ storageKey, url, poster }: { storageKey?: string; url?: string; poster?: string }) {
    const state = useMediaPreviewSource(storageKey, url, true);
    if (state.src && !state.failed) return <video src={state.src} poster={poster} muted autoPlay loop playsInline className="size-full object-contain" onError={state.setFailed} />;
    return <div className="relative size-full">{poster && <img src={poster} alt="" className="size-full object-contain" />}
        {(state.failed || !poster) && <div className="absolute inset-0"><PreviewPlaceholder video message={state.failed ? "无法播放此视频" : "正在加载视频…"} /></div>}
    </div>;
}
