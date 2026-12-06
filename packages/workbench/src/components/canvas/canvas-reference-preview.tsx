import { useEffect, useState, useSyncExternalStore } from "react";
import { FileText, Image, Music2, Video } from "lucide-react";
import type { CanvasResourceReference } from "@workbench/lib/canvas/canvas-resource-references";
import { loadVideoPreview } from "@workbench/services/file-storage";
import { getImagePreviewRevision, loadImagePreview, previewUrlFor, subscribeImagePreviews } from "@workbench/services/image-storage";
import { network } from "@workbench/services/network/runtime";

export function loadReferencePoster(reference: Pick<CanvasResourceReference, "kind" | "storageKey" | "signal">) {
    const { kind, storageKey, signal } = reference;
    if (!storageKey || signal.aborted) return;
    if (kind === "image") return loadImagePreview(storageKey);
    if (kind === "video") return loadVideoPreview(storageKey, signal);
}

export function referenceVideoFrameSource(reference: CanvasResourceReference) {
    return reference.kind === "video" && !reference.storageKey && reference.sourceUrl
        ? network.url(reference.sourceUrl)
        : undefined;
}

export function seekReferencePreviewFrame(video: HTMLVideoElement) {
    if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = Math.min(0.1, video.duration / 2);
    }
}

export function CanvasReferencePreview({ reference }: { reference: CanvasResourceReference }) {
    useSyncExternalStore(subscribeImagePreviews, getImagePreviewRevision);
    const [failed, setFailed] = useState<string>();
    const { kind, storageKey, signal } = reference;
    useEffect(() => {
        void loadReferencePoster({ kind, storageKey, signal })?.catch(() => {});
    }, [kind, storageKey, signal]);

    const poster = kind === "image" || kind === "video" ? previewUrlFor(storageKey) : undefined;
    if (poster && poster !== failed) {
        return <img src={poster} alt="" onError={() => setFailed(poster)} className="size-9 shrink-0 rounded-md object-cover" />;
    }
    const src = referenceVideoFrameSource(reference);
    if (src && src !== failed) {
        return <video src={src} muted playsInline preload="metadata" aria-hidden="true" onLoadedMetadata={(event) => seekReferencePreviewFrame(event.currentTarget)} onError={() => setFailed(src)} className="pointer-events-none size-9 shrink-0 rounded-md object-cover" />;
    }
    const Icon = kind === "audio" ? Music2 : kind === "video" ? Video : kind === "image" ? Image : FileText;
    return <span className="grid size-9 shrink-0 place-items-center rounded-md bg-black/10"><Icon className="size-4" /></span>;
}
