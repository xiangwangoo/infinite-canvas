import { parsePixelSize } from "@workbench/lib/media-size";

/** Codex 的生图工具不提供尺寸参数，在保存前调整输出像素。 */
export async function resizeCodexImage(source: string, size: string | undefined, signal?: AbortSignal): Promise<string> {
    const target = parsePixelSize(size || "");
    if (!target) return source;
    signal?.throwIfAborted();
    const response = await fetch(source, { signal });
    if (!response.ok) throw new Error("无法读取 Codex 生成的图片");
    const image = await createImageBitmap(await response.blob());
    try {
        signal?.throwIfAborted();
        if (image.width === target.width && image.height === target.height) return source;
        const canvas = document.createElement("canvas");
        canvas.width = target.width;
        canvas.height = target.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("无法调整 Codex 图片尺寸");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, target.width, target.height);
        signal?.throwIfAborted();
        return canvas.toDataURL("image/png");
    } finally {
        image.close();
    }
}
