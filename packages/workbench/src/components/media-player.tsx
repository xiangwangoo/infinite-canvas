import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { CircleAlert, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { PluginError, pluginErrorMessages } from "@infinite-canvas/shared/plugins";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { readMediaBlob } from "@workbench/services/file-storage";
import { getImagePreviewRevision, loadImagePreview, previewUrlFor, subscribeImagePreviews } from "@workbench/services/image-storage";
import { network } from "@workbench/services/network/runtime";
import "./media-player.css";

type Source = { kind: "video" | "audio"; storageKey?: string; url?: string; signal?: AbortSignal };
type CanvasSource = { projectId: string; nodeId: string; contributionId: string };
type VideoPlayback = CanvasSource & { storageKey?: string; url?: string; src: string; signal: AbortSignal };
const videoPlaybacks = new WeakMap<HTMLVideoElement, VideoPlayback>();

export function readVideoPlayhead(element: HTMLVideoElement | null, projectId: string, nodeId: string, resource: { storageKey?: string; url?: string; contributionId: string }): number {
    const playback = element && videoPlaybacks.get(element);
    if (!element || !playback || playback.signal.aborted || !element.isConnected) throw new PluginError("PLUGIN_OPERATION_FAILED");
    const sameNode = playback.projectId === projectId && playback.nodeId === nodeId;
    const sameResource = playback.contributionId === resource.contributionId && playback.storageKey === resource.storageKey && playback.url === resource.url;
    if (!sameNode || !sameResource || element.getAttribute("src") !== playback.src || element.currentSrc !== element.src || element.error || element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !Number.isFinite(element.currentTime)) throw new PluginError("PLUGIN_OPERATION_FAILED");
    return element.currentTime;
}

type MediaPlayerProps = { source: Source; read?: (key: string | undefined, url: string | undefined, signal: AbortSignal) => Promise<Blob>; canvas?: CanvasSource; className?: string };

export function MediaPlayer(props: MediaPlayerProps) {
    return props.source.kind === "video" && props.canvas ? <CanvasVideoPreview {...props} canvas={props.canvas} /> : <StandardMediaPlayer {...props} />;
}

function CanvasVideoPreview({ source, read, canvas, className }: MediaPlayerProps & { canvas: CanvasSource }) {
    const video = useRef<HTMLVideoElement>(null);
    const [ready, setReady] = useState(false);
    const [playbackError, setPlaybackError] = useState<string>();
    const [muted, setMuted] = useState(true);
    const [playing, setPlaying] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.5);
    const { storageKey, url, signal: parentSignal } = source;
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const poster = previewUrlFor(storageKey);
    useEffect(() => { void loadImagePreview(storageKey); }, [storageKey]);
    useEffect(() => {
        const element = video.current;
        if (!element || parentSignal?.aborted) return;
        const controller = new AbortController();
        const signal = parentSignal ? AbortSignal.any([parentSignal, controller.signal]) : controller.signal;
        let ownedUrl: string | undefined;
        setReady(false);
        setPlaybackError(undefined);
        const close = () => {
            element.pause();
            if (videoPlaybacks.get(element)?.signal === signal) videoPlaybacks.delete(element);
            element.removeAttribute("src");
            element.load();
            if (ownedUrl) { URL.revokeObjectURL(ownedUrl); ownedUrl = undefined; }
        };
        signal.addEventListener("abort", close, { once: true });
        void (async () => {
            try {
                const blob = storageKey ? await (read ? read(storageKey, url, signal) : readMediaBlob(storageKey, url, { signal })) : undefined;
                signal.throwIfAborted();
                const src = blob ? (ownedUrl = URL.createObjectURL(blob)) : url ? network.url(url) : undefined;
                if (!src) throw new PluginError("PLUGIN_NOT_FOUND");
                element.setAttribute("src", src);
                videoPlaybacks.set(element, { ...canvas, storageKey, url, src, signal });
                setReady(true);
            } catch (error) {
                if (!signal.aborted) {
                    console.error("[media] preview", error);
                    setPlaybackError("无法读取视频文件");
                }
            }
        })();
        return () => { controller.abort(); signal.removeEventListener("abort", close); close(); };
    }, [storageKey, url, parentSignal, read, canvas.projectId, canvas.nodeId, canvas.contributionId]);
    const togglePlayback = () => {
        const element = video.current;
        if (!element || !ready) return;
        if (element.paused) void element.play().catch(() => {});
        else element.pause();
    };
    const onVideoError = (element: HTMLVideoElement) => {
        const error = element.error;
        if (!element.hasAttribute("src") || !error) return;
        setReady(false);
        setPlaying(false);
        setPlaybackError(error.code === MediaError.MEDIA_ERR_DECODE || error.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
            ? pluginErrorMessages.PLUGIN_VIDEO_UNPLAYABLE
            : "无法读取视频文件");
    };
    const formatTime = (seconds: number) => {
        const time = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
        return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
    };
    return <div className="group/video relative h-full w-full overflow-hidden rounded-lg" data-canvas-no-zoom>
        <video ref={video} muted={muted} playsInline loop preload="metadata" poster={poster} className={cn("block h-full w-full cursor-pointer object-cover", className)} data-canvas-video={canvas.nodeId}
            onClick={(event) => { event.stopPropagation(); togglePlayback(); }}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
            onError={(event) => onVideoError(event.currentTarget)}
            onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); event.currentTarget.volume = volume; }} />
        {playbackError ? <div role="status" title={playbackError} className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/80 px-2 text-center text-muted-foreground">
            <CircleAlert className="size-4 shrink-0" />
            <span className="text-xs">视频无法播放</span>
            <span className="text-[10px] leading-tight">{playbackError}</span>
        </div> : <div className="absolute inset-x-2 bottom-2 z-10 flex items-center gap-1.5 text-white opacity-0 drop-shadow-md transition-opacity group-hover/video:opacity-100 focus-within:opacity-100"
            onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
            <button type="button" aria-label={playing ? "暂停视频" : "播放视频"} onClick={togglePlayback} disabled={!ready} className="grid size-6 shrink-0 place-items-center">
                {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
            </button>
            <span className="shrink-0 text-[10px] tabular-nums">{formatTime(elapsed)}</span>
            <input aria-label="视频进度" type="range" min={0} max={Number.isFinite(duration) && duration > 0 ? duration : 1} step="0.01" value={Math.min(elapsed, Number.isFinite(duration) && duration > 0 ? duration : 1)}
                onChange={(event) => { const time = Number(event.currentTarget.value); if (video.current) video.current.currentTime = time; setElapsed(time); }}
                className="canvas-video-progress min-w-3 flex-1 cursor-pointer"
                style={{ "--video-progress": `${duration > 0 && Number.isFinite(duration) ? Math.max(0, Math.min(100, elapsed / duration * 100)) : 0}%` } as CSSProperties} />
            <span className="shrink-0 text-[10px] tabular-nums">{formatTime(duration)}</span>
            <div className="group/sound relative flex shrink-0 items-center">
                <div className="pointer-events-none absolute bottom-full left-1/2 mb-1 flex h-24 w-6 -translate-x-1/2 items-center justify-center rounded-md bg-[#262626]/90 py-2 opacity-0 transition-opacity group-hover/sound:pointer-events-auto group-hover/sound:opacity-100 group-focus-within/sound:pointer-events-auto group-focus-within/sound:opacity-100">
                    <input aria-label="音量" type="range" min={0} max={1} step="0.01" value={muted ? 0 : volume}
                        onChange={(event) => { const next = Number(event.currentTarget.value); setVolume(next); setMuted(next === 0); if (video.current) video.current.volume = next; }}
                        className="canvas-video-volume h-20 w-4 cursor-pointer" style={{ writingMode: "vertical-lr", direction: "rtl", "--video-volume": `${muted ? 0 : volume * 100}%` } as CSSProperties} />
                </div>
                <button type="button" aria-label={muted ? "打开声音" : "关闭声音"} title={muted ? "打开声音" : "关闭声音"} className="grid size-6 place-items-center"
                    onClick={() => { if (muted && volume === 0) { setVolume(0.5); if (video.current) video.current.volume = 0.5; } setMuted((value) => !value); }}>
                    {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
            </div>
        </div>}
    </div>;
}

function StandardMediaPlayer({ source, read, canvas, className }: MediaPlayerProps) {
    const { kind, storageKey, url, signal: parentSignal } = source;
    const video = useRef<HTMLVideoElement>(null);
    const audio = useRef<HTMLAudioElement>(null);
    const current = useRef<((notify?: boolean) => void) | null>(null);
    const [phase, setPhase] = useState<"idle" | "loading" | "ready">("idle");
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const poster = kind === "video" ? previewUrlFor(storageKey) : undefined;
    // 浏览器无法下载保存的外链视频没有封面图，直接让视频元素加载开头画面作为封面。
    const remotePoster = kind === "video" && !storageKey && url ? network.url(url) : undefined;
    useEffect(() => { if (kind === "video") void loadImagePreview(storageKey); }, [kind, storageKey]);
    useLayoutEffect(() => {
        setPhase("idle");
        return () => current.current?.(false);
    }, [kind, storageKey, url, parentSignal, canvas?.projectId, canvas?.nodeId, canvas?.contributionId]);

    const start = async () => {
        const videoElement = kind === "video" ? video.current : null;
        const element = videoElement ?? audio.current;
        if (!element || parentSignal?.aborted) return;
        current.current?.();
        const controller = new AbortController();
        const signal = parentSignal ? AbortSignal.any([parentSignal, controller.signal]) : controller.signal;
        let ownedUrl: string | undefined;
        const close = (notify = true) => {
            if (current.current !== close) return;
            current.current = null;
            signal.removeEventListener("abort", cancel);
            element.removeEventListener("error", onMediaError);
            controller.abort();
            if (videoElement && videoPlaybacks.get(videoElement)?.signal === signal) videoPlaybacks.delete(videoElement);
            element.pause();
            element.removeAttribute("src");
            element.load();
            if (ownedUrl) URL.revokeObjectURL(ownedUrl);
            if (notify) setPhase("idle");
        };
        const cancel = () => close();
        const fail = (error: unknown) => {
            if (signal.aborted || current.current !== close) return;
            console.error("[media] playback", error);
            close();
            toast.error(kind === "video" ? "视频暂时无法播放，请重试。" : "音频暂时无法播放，请重试。", workbenchMessageOptions.error);
        };
        const onMediaError = () => { if (element.error) fail(element.error); };
        current.current = close;
        signal.addEventListener("abort", cancel, { once: true });
        element.addEventListener("error", onMediaError);
        setPhase("loading");
        try {
            let src: string;
            if (storageKey) {
                const blob = read ? await read(storageKey, url, signal) : await readMediaBlob(storageKey, url, { signal });
                signal.throwIfAborted();
                src = ownedUrl = URL.createObjectURL(blob);
            } else {
                if (!url) throw new PluginError("PLUGIN_NOT_FOUND");
                src = network.url(url);
            }
            element.setAttribute("src", src);
            if (videoElement && canvas) videoPlaybacks.set(videoElement, { ...canvas, storageKey, url, src, signal });
            setPhase("ready");
            try { await element.play(); }
            catch (error) {
                if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError")) return;
                throw error;
            }
        } catch (error) { fail(error); }
    };

    return <>
        {kind === "video" ? <video ref={video} controls playsInline preload="none" poster={poster} className={cn(className, phase !== "ready" && "hidden")} data-canvas-video={canvas?.nodeId} data-canvas-no-zoom /> : <audio ref={audio} controls preload="none" className={cn(className, phase !== "ready" && "hidden")} data-canvas-no-zoom />}
        {phase !== "ready" ? <button type="button" data-canvas-no-zoom className={cn(className, "relative flex min-h-9 items-center justify-center bg-transparent bg-contain bg-center bg-no-repeat text-sm hover:opacity-75")} style={poster ? { backgroundImage: `url("${poster}")` } : undefined} onMouseDown={(event) => event.stopPropagation()} onClick={(event) => {
            event.stopPropagation();
            if (phase === "loading") current.current?.();
            else void start();
        }}>
            {remotePoster ? <video src={remotePoster} muted playsInline preload="metadata" onLoadedMetadata={(event) => { event.currentTarget.currentTime = Math.min(0.1, event.currentTarget.duration / 2); }} onError={(event) => console.error("[media] poster", event.currentTarget.error)} className="pointer-events-none absolute inset-0 size-full object-contain" /> : null}
            <span className={cn("relative flex items-center gap-2", (poster || remotePoster) && "rounded-full bg-black/55 px-3 py-1.5 text-white")}>
                {phase === "loading" ? <><X className="size-4" />取消加载</> : <><Play className="size-4" />{kind === "video" ? "播放视频" : "播放音频"}</>}
            </span>
        </button> : null}
    </>;
}
