import { PluginError } from "@infinite-canvas/shared/plugins";
import { useAssetStore, type Asset } from "@workbench/stores/use-asset-store";
import { uploadMediaFile } from "./file-storage";
import { imageBlobDimensions, resolveImageInput, saveImageBlob, uploadImage, type UploadedImage } from "./image-storage";

type AssetDetails = Pick<Asset, "title" | "source" | "note"> & Partial<Pick<Asset, "coverUrl" | "metadata" | "folderId">>;

export async function saveMediaAsset(source: Blob | string | null, kind: "image" | "video" | "audio", details: AssetDetails, signal?: AbortSignal, target?: Asset): Promise<string> {
    signal?.throwIfAborted();
    let data: Asset["data"];
    let durationMs: number | undefined;
    if (source === null) {
        if (!target || target.kind !== kind) throw new PluginError("PLUGIN_NOT_FOUND");
        data = target.data;
    } else if (kind === "image") {
        const input = typeof source === "string" ? await resolveImageInput(source, { signal }) : { blob: source };
        if ("blob" in input) {
            const meta = await imageBlobDimensions(input.blob, signal);
            signal?.throwIfAborted();
            data = { width: meta.width ?? 0, height: meta.height ?? 0, bytes: input.blob.size, mimeType: input.blob.type, storageKey: await saveImageBlob(input.blob) };
        } else {
            const image: UploadedImage = "external" in input ? input.external : await uploadImage(input.url, { signal });
            data = { dataUrl: image.url, storageKey: image.storageKey, width: image.width, height: image.height, bytes: image.bytes, mimeType: image.mimeType };
        }
    } else {
        const media = await uploadMediaFile(source, kind, signal, { requireVideoFrame: kind === "video" && typeof source !== "string" });
        data = { url: media.url, storageKey: media.storageKey, width: media.width || 0, height: media.height || 0, bytes: media.bytes, mimeType: media.mimeType };
        durationMs = media.durationMs;
    }
    signal?.throwIfAborted();
    const store = useAssetStore.getState();
    const next = { coverUrl: "", ...details, ...(durationMs !== undefined && { metadata: { ...details.metadata, durationMs } }), kind, data };
    if (!target) return store.addAsset(next);
    if (!store.assets.includes(target)) throw new PluginError("PLUGIN_CONFLICT");
    store.updateAsset(target.id, next);
    return target.id;
}
