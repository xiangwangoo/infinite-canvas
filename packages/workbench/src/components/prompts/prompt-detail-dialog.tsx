import { Copy, FileText, FolderPlus, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";

import { formatPromptDate, type Prompt } from "@workbench/services/api/prompts";

type PromptDetailDialogProps = {
    prompt: Prompt | null;
    onClose: () => void;
    onCopy: (prompt: string) => void;
    onSaveAsset?: (prompt: Prompt) => void;
    onAddToCanvas?: (prompt: Prompt) => void;
    constrainToContainer?: boolean;
    hoverPreview?: { onEnter: () => void; onLeave: () => void };
    container?: HTMLElement | null;
};

export function PromptDetailDialog({ prompt: selected, onClose, onCopy, onSaveAsset, onAddToCanvas, constrainToContainer, hoverPreview, container: parent }: PromptDetailDialogProps) {
    const [closing, setClosing] = useState<{ prompt: Prompt; container?: HTMLElement | null } | null>(null);
    const prompt = selected ?? closing?.prompt;
    const container = selected ? parent : closing?.container;
    const trigger = useRef<HTMLElement | null>(null);
    const images = prompt ? [...new Set([prompt.coverUrl, ...prompt.referenceImageUrls].map((url) => url.trim()).filter(Boolean))] : [];
    const layer = { zIndex: container ? 1200 : 1000 };
    const position = constrainToContainer && container ? "absolute" : "fixed";
    return (
        <Dialog.Root modal={!hoverPreview} open={Boolean(selected)} onOpenChange={(open) => {
            if (open || !selected) return;
            if (!hoverPreview) setClosing({ prompt: selected, container: parent });
            onClose();
        }}>
            {prompt && <Dialog.Portal container={container}>
                {!hoverPreview && <Dialog.Overlay className={`${position} inset-0 bg-black/45 duration-300 motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0`} style={layer} />}
                <Dialog.Content aria-describedby={undefined} style={layer}
                    onPointerEnter={hoverPreview?.onEnter} onPointerLeave={hoverPreview?.onLeave}
                    onInteractOutside={(event) => {
                        if (hoverPreview && event.target instanceof Element && event.target.closest("[data-canvas-prompt-row]")) {
                            event.preventDefault();
                        }
                    }}
                    data-canvas-shortcuts-ignore={constrainToContainer || undefined}
                    className={`workbench-dialog prompt-detail ${position} top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[8px] ${hoverPreview ? "shadow-xl" : ""} bg-(--workbench-elevated-panel) text-(--workbench-elevated-text) outline-none duration-300 motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:zoom-in-95 motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0 motion-safe:data-closed:zoom-out-95`}
                    data-has-images={images.length > 0}
                    onOpenAutoFocus={(event) => {
                        if (hoverPreview) {
                            trigger.current = null;
                            event.preventDefault();
                            return;
                        }
                        trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                    }}
                    onEscapeKeyDown={(event) => event.stopPropagation()}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        setClosing(null);
                        if (trigger.current?.isConnected && (document.activeElement === document.body || document.activeElement === container || event.currentTarget instanceof HTMLElement && event.currentTarget.contains(document.activeElement))) {
                            trigger.current.focus({ preventScroll: true });
                        }
                    }}>
                    <Dialog.Close aria-label="关闭" className="absolute right-3 top-3 grid size-8 cursor-pointer place-items-center rounded text-current/50 transition hover:bg-muted hover:text-current">
                        <X aria-hidden className="size-5" />
                    </Dialog.Close>
                    <header className="px-4 py-4 pr-12 sm:px-6 sm:pr-14">
                        <Dialog.Title className="line-clamp-2 text-base font-semibold leading-6 wrap-anywhere" title={prompt.title}>{prompt.title}</Dialog.Title>
                    </header>
                    <div className="prompt-detail-body" key={prompt.sourceId + ":" + prompt.id}>
                        {images.length > 0 && <PromptDetailGallery title={prompt.title} images={images} />}
                        <section role="region" aria-label="提示词内容" tabIndex={0} className="prompt-detail-text min-w-0 px-4 py-4 sm:px-6">
                            <h3 className="text-xs font-semibold text-muted-foreground">提示词</h3>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere">{prompt.prompt}</p>
                            {prompt.description && prompt.description.trim() !== prompt.prompt.trim() && <p className="mt-4 text-sm leading-6 text-muted-foreground">{prompt.description}</p>}
                            {prompt.preview && prompt.preview.trim() !== prompt.prompt.trim() && <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs leading-5 wrap-anywhere">{prompt.preview}</pre>}
                            <div className="mt-4 flex flex-wrap gap-1.5">
                                {prompt.tags.map((tag) => <span key={tag} className="prompt-detail-tag">{tag}</span>)}
                            </div>
                            {prompt.author && <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">{`作者：${prompt.author}`}</p>}
                            {(prompt.createdAt || prompt.updatedAt) && <div className="mt-4 text-xs text-stone-500 dark:text-stone-400">
                                {prompt.createdAt && `创建：${formatPromptDate(prompt.createdAt)}`}
                                {prompt.createdAt && prompt.updatedAt && " · "}
                                {prompt.updatedAt && `更新：${formatPromptDate(prompt.updatedAt)}`}
                            </div>}
                        </section>
                    </div>
                    <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3 sm:px-6">
                        {onSaveAsset && <Button type="button" size="sm" variant="outline" onClick={() => onSaveAsset(prompt)}><FolderPlus className="size-4" />加入我的资产</Button>}
                        <Button size="sm" type="button" variant={onAddToCanvas ? "outline" : "default"} onClick={() => onCopy(prompt.prompt)}><Copy className="size-4" />复制提示词</Button>
                        {onAddToCanvas && <Button size="sm" type="button" onClick={() => onAddToCanvas(prompt)}><Plus className="size-4" />添加到画布</Button>}
                    </footer>
                </Dialog.Content>
            </Dialog.Portal>}
        </Dialog.Root>
    );
}

function PromptDetailGallery({ title, images }: { title: string; images: string[] }) {
    const [selected, setSelected] = useState("");
    const [failed, setFailed] = useState<string[]>([]);
    const available = images.filter((url) => !failed.includes(url));
    const current = available.includes(selected) ? selected : available[0];

    return <figure className="prompt-detail-gallery m-0" aria-label="参考图片">
        <div className="prompt-detail-stage">
            {current
                ? <img key={current} src={current} alt={title + " · 图 " + (images.indexOf(current) + 1)} decoding="async"
                    onError={() => setFailed((old) => old.includes(current) ? old : [...old, current])} />
                : <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><FileText aria-hidden className="size-7" />图片暂时无法加载</div>}
        </div>
        {available.length > 1 && <figcaption className="prompt-detail-thumbnails">
            <div className="prompt-detail-thumbnail-list thin-scrollbar" role="group" aria-label="切换参考图">
                {available.map((url) => (
                    <button type="button" key={url} aria-label={"查看图 " + (images.indexOf(url) + 1)} aria-pressed={current === url} onClick={() => setSelected(url)}>
                        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed((old) => old.includes(url) ? old : [...old, url])} />
                    </button>
                ))}
            </div>
            <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">{available.indexOf(current) + 1} / {available.length}</span>
        </figcaption>}
    </figure>;
}
