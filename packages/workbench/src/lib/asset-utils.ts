import type { CanvasAssetInput } from "@infinite-canvas/plugin-sdk";
import type { Asset } from "@workbench/stores/use-asset-store";

/** 本地播放/显示地址属于宿主，正文、备注和插件元数据里的同名字段属于资产。 */
export function serializeAsset(asset: Asset): Asset {
    const coverUrl = asset.coverUrl.startsWith("blob:") ? "" : asset.coverUrl;
    if (asset.kind === "image") {
        const { dataUrl, storageKey } = asset.data;
        if (dataUrl?.startsWith("blob:") || (storageKey && dataUrl?.startsWith("data:"))) return { ...asset, coverUrl, data: { ...asset.data, dataUrl: "" } };
    }
    if (asset.kind === "video" || asset.kind === "audio") {
        const { url, storageKey } = asset.data;
        if (url?.startsWith("blob:") || (storageKey && url?.startsWith("data:"))) return { ...asset, coverUrl, data: { ...asset.data, url: "" } };
    }
    return { ...asset, coverUrl };
}

export function toCanvasAssetInput(asset: Asset): CanvasAssetInput {
    if (asset.kind === "text") return { kind: "text", content: asset.data.content, title: asset.title };
    if (asset.kind === "video" || asset.kind === "audio") return { kind: asset.kind, title: asset.title, ...asset.data };
    const { dataUrl, ...data } = asset.data;
    return { kind: "image", title: asset.title, url: dataUrl, ...data };
}

export const assetCategories = [
    { id: "generated", label: "生成历史" },
    { id: "saved", label: "我保存的" },
    { id: "uploaded", label: "我上传的" },
] as const;
export type AssetCategory = typeof assetCategories[number]["id"];

export function assetCategory(asset: Asset): AssetCategory {
    if (["上传", "导入", "参考图", "粘贴", "拖入"].includes(asset.source ?? "")) return "uploaded";
    if (asset.source === "生成" || asset.source === "创作" || asset.metadata?.source === "create-page") return "generated";
    return "saved";
}

export function assetDayKey(time: number) {
    if (!Number.isFinite(time)) return "日期未知";
    const date = new Date(time);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
