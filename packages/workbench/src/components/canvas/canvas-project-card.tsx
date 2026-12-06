import { useEffect, useRef, useState } from "react";
import { Download, Ellipsis, ExternalLink, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";
import { loadImagePreview } from "@workbench/services/image-storage";
import { network } from "@workbench/services/network/runtime";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";

import { useCanvasStore, type CanvasProject } from "@workbench/stores/canvas/use-canvas-store";
import { useCanvasUiStore } from "@workbench/stores/canvas/use-canvas-ui-store";
import { useProjectExport } from "@workbench/hooks/use-project-export";
import { useCanvasTitleEditor } from "@workbench/hooks/use-canvas-title-editor";

export function CanvasProjectCard({ project }: { project: CanvasProject }) {
    const exportProjects = useProjectExport();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const setDeleteIds = useCanvasUiStore((state) => state.setDeleteProjectIds);
    const deletionStatus = useCanvasStore((state) => state.projectDeletions[project.id]);
    const title = useCanvasTitleEditor(project.id, project.title, undefined, Boolean(deletionStatus));
    const { displayTitle } = title;
    const cover = project.nodes.flatMap((node) => {
        if (node.type !== CanvasNodeType.Image || !node.metadata) return [];
        const { storageKey, content, images } = node.metadata;
        if (storageKey || content) return [{ id: node.id, storageKey, content }];
        const image = images?.find((item) => item.storageKey || item.content);
        return image ? [{ id: node.id, storageKey: image.storageKey, content: image.content }] : [];
    })[0];
    const open = () => {
        navigate(`/canvas/${project.id}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`);
    };

    const menuItemClass = "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&>svg]:size-4 [&>svg]:shrink-0";
    const date = new Date(project.updatedAt);
    const dateLabel = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

    return (
        <article className="min-w-0">
            <button type="button" aria-label={`打开画布：${displayTitle}`} disabled={Boolean(deletionStatus)} data-thumbnail-hover={!deletionStatus ? "" : undefined} onClick={open} className="block w-full cursor-pointer overflow-hidden rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default">
                <ProjectCover key={JSON.stringify([cover?.id, cover?.storageKey, cover?.content])} storageKey={cover?.storageKey} content={cover?.content} />
            </button>
            <div className="mt-1.5 flex h-6 items-center gap-1 px-1">
                <h2 className="min-w-0 flex-1 text-sm font-medium leading-6">
                    <span ref={title.titleRef} className="block">
                        {title.editing ? <input
                            {...title.inputProps}
                            className="block h-6 w-full min-w-0 border-0 bg-transparent p-0 text-inherit outline-none"
                        /> : <button
                            type="button"
                            disabled={Boolean(deletionStatus)}
                            {...title.buttonProps}
                            className="block w-full min-w-0 cursor-text truncate rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring"
                        >{displayTitle}</button>}
                    </span>
                </h2>
                <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                        <Button type="button" variant="ghost" size="icon-xs" disabled={deletionStatus === "pending"} aria-label="更多操作" className="size-6 shrink-0 rounded-md text-muted-foreground focus-visible:ring-2">
                            {deletionStatus === "pending" ? <LoaderCircle className="size-4 animate-spin" /> : <Ellipsis className="size-4" />}
                        </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content align="end" sideOffset={5} className="z-50 min-w-40 rounded-xl border bg-popover p-1 text-popover-foreground shadow-md" onCloseAutoFocus={(event) => {
                            if (title.isEditing()) {
                                event.preventDefault();
                                title.inputRef.current?.focus({ preventScroll: true });
                            }
                        }}>
                            <DropdownMenu.Item className={menuItemClass} disabled={Boolean(deletionStatus)} onSelect={open}><ExternalLink />打开</DropdownMenu.Item>
                            <DropdownMenu.Item className={menuItemClass} disabled={Boolean(deletionStatus)} onSelect={title.start}><Pencil />重命名</DropdownMenu.Item>
                            <DropdownMenu.Item className={menuItemClass} disabled={Boolean(deletionStatus)} onSelect={() => void exportProjects([project], displayTitle)}><Download />导出画布</DropdownMenu.Item>
                            <DropdownMenu.Separator className="my-1 h-px bg-border" />
                            <DropdownMenu.Item className={`${menuItemClass} text-destructive`} onSelect={() => setDeleteIds([project.id])}>
                                <Trash2 />{deletionStatus === "error" ? "重试删除" : "删除画布"}
                            </DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu.Root>
            </div>
            <p className="px-1 text-xs leading-5 text-muted-foreground">
                {deletionStatus === "pending" ? "正在删除画布…" : deletionStatus === "error" ? "删除未完成，请重试" : <time dateTime={dateLabel}>{dateLabel}</time>}
            </p>
        </article>
    );
}

function ProjectCover({ storageKey, content }: { storageKey?: string; content?: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const [preview, setPreview] = useState<string>();
    const [broken, setBroken] = useState<string[]>([]);
    useEffect(() => {
        if (!storageKey || !ref.current) return;
        let cancelled = false;
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            void loadImagePreview(storageKey).then((url) => { if (!cancelled) setPreview(url); }).catch(() => {});
        }, { rootMargin: "200px" });
        observer.observe(ref.current);
        return () => { cancelled = true; observer.disconnect(); };
    }, [storageKey]);
    const original = content && !content.startsWith("blob:") ? network.url(content) : undefined;
    const url = [preview, original].find((src) => src && !broken.includes(src));
    return <div ref={ref} data-canvas-project-cover={storageKey || content ? "" : undefined} className="flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-foreground/5">
        {url && <img data-thumbnail-image src={url} alt="" loading="lazy" decoding="async" className="size-full object-cover" onError={() => setBroken((urls) => [...urls, url])} />}
    </div>;
}
