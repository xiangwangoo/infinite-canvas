import type { ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";

export function hasNodeMedia(node: ReadonlyCanvasNode) {
    return Boolean(node.metadata?.storageKey || node.metadata?.content);
}

export function getImageGenerationPrompt(node: ReadonlyCanvasNode): string | undefined {
    const metadata = node.metadata;
    if (node.type !== CanvasNodeType.Image || !metadata || metadata.mediaOrigin === "upload" ||
        metadata.status === "loading" || metadata.status === "error") return undefined;
    if (metadata.mediaOrigin !== "generation" && !metadata.generationType && !metadata.model) return undefined;
    return metadata.prompt?.trim() ? metadata.prompt : undefined;
}

export function isUploadedVisualNode(node: ReadonlyCanvasNode) {
    if (node.type !== CanvasNodeType.Image && node.type !== CanvasNodeType.Video) return false;
    const metadata = node.metadata;
    if (!hasNodeMedia(node) && !metadata?.images?.some((image) => image.storageKey || image.content)) return false;
    if (metadata?.mediaOrigin) return metadata.mediaOrigin === "upload";
    return !(
        metadata?.generationType ||
        metadata?.model ||
        metadata?.primaryImageId ||
        metadata?.tasks?.length ||
        metadata?.webVideoTask ||
        metadata?.webVideoSubmissionId ||
        metadata?.prompt ||
        metadata?.composerContent
    );
}

/**
 * 本地模型结果使用同源素材地址，保存到画布时复用已有文件。
 */
export function storedAssetFromUrl(url: string) {
    const match = /^\/api\/assets\/(images|media)\/([^/?#]+)$/.exec(url);
    return match ? { collection: match[1] as "images" | "media", key: decodeURIComponent(match[2]) } : undefined;
}
