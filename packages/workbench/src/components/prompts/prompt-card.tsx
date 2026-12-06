import { Copy, FileText, FolderPlus } from "lucide-react";
import { useState } from "react";
import { hasCornerWatermark } from "./prompt-preview-watermark";
import type { Prompt } from "@workbench/services/api/prompts";

type PromptCardProps = { item: Prompt; onOpen: () => void; onCopy: () => void; onSave?: () => void; compact?: boolean; hideMissingPreview?: boolean };

export function PromptCard({ item, onOpen, onCopy, onSave, compact = false, hideMissingPreview = false }: PromptCardProps) {
    const [failedUrls, setFailedUrls] = useState<string[]>([]);
    const [loadedUrl, setLoadedUrl] = useState<string>();
    const [hiddenUrls, setHiddenUrls] = useState<string[]>([]);
    const src = [item.coverUrl, ...item.referenceImageUrls].find((url) => url?.trim() && !failedUrls.includes(url) && (!hideMissingPreview || !hiddenUrls.includes(url)));
    if (hideMissingPreview && !src) return null;
    const placeholder = <div data-prompt-text-cover className={`flex flex-col justify-center gap-1.5 bg-muted/70 p-4 text-muted-foreground ${compact ? "aspect-square" : "min-h-32"}`}>
        <FileText className="mb-1 size-5 opacity-55" aria-hidden="true" />
        {!compact && <span className="line-clamp-2 text-sm font-semibold text-foreground">{item.title}</span>}
        <span className="line-clamp-2 text-xs">{compact ? "无预览图" : item.description || item.category || "无预览图"}</span>
        {!compact && <span className="text-[11px] opacity-65">无预览图 · 可查看提示词</span>}
    </div>;
    return <article data-thumbnail-hover className={`prompt-card group relative overflow-hidden rounded-lg ${compact ? "" : "transition-shadow"}`}>
        <button type="button" aria-label={item.title} className="prompt-card-cover block w-full cursor-pointer text-left" onClick={onOpen}>
            {src ? <img data-thumbnail-image key={src} src={src} alt={item.title} loading="lazy" onLoad={({ currentTarget }) => {
                setLoadedUrl(src);
                if (hideMissingPreview) void hasCornerWatermark(currentTarget).then((marked) => {
                    if (marked) setHiddenUrls((urls) => urls.includes(src) ? urls : [...urls, src]);
                });
            }}
                onError={() => setFailedUrls((urls) => urls.includes(src) ? urls : [...urls, src])}
                className={compact ? "aspect-square w-full object-cover" : `block h-auto w-full ${loadedUrl !== src ? "aspect-[3/4] bg-muted" : ""}`} /> : placeholder}
        </button>
        {compact ? <button type="button" className="block w-full cursor-pointer px-3 py-2.5 text-left" onClick={onOpen}>
            <h2 className="line-clamp-1 text-sm font-semibold">{item.title}</h2>
        </button> : <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/75 via-black/40 to-transparent p-3 pt-8 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100`}>
            {src && <h2 className="line-clamp-2 text-sm font-semibold text-white">{item.title}</h2>}
            <div className="pointer-events-auto flex gap-1.5">
                <button type="button" className="inline-flex h-7 items-center gap-1 rounded bg-white/15 px-2 text-xs text-white backdrop-blur hover:bg-white/30" onClick={onCopy}><Copy className="size-3.5" />复制</button>
                {onSave && <button type="button" className="inline-flex h-7 items-center gap-1 rounded bg-white/15 px-2 text-xs text-white backdrop-blur hover:bg-white/30" onClick={onSave}><FolderPlus className="size-3.5" />加入资产</button>}
            </div>
        </div>}
    </article>;
}
