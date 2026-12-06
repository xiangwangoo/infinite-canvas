import { useLayoutEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import { Menu } from "lucide-react";
import type { PluginContext } from "@infinite-canvas/plugin-sdk";
import type { ScopeBinding } from "@infinite-canvas/plugin-sdk/runtime";
import { applicationActions } from "@infinite-canvas/plugin-sdk/builtin";
import { AppBrandMark } from "@workbench/components/layout/app-brand-mark";
import { CanvasMenuContent } from "@workbench/components/canvas/canvas-menu-content";
import { useCanvasTitleEditor } from "@workbench/hooks/use-canvas-title-editor";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { useCanvasStore } from "@workbench/stores/canvas/use-canvas-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";

type CanvasActionProps = { ctx: PluginContext; canvasScope: ScopeBinding };

let registered = false;
export function registerBuiltinCanvasLeadingActions() {
    if (registered) return;
    registered = true;
    builtinPlugin.extensions.contribute(applicationActions, {
        id: "builtin:canvas-leading-actions",
        value: {
            transform: ({ ctx, target, items }) => {
                if (target.region !== "canvas-leading") return [...items];
                const canvasScope = target.canvasScope!;
                return [
                    { id: "builtin:project-menu", type: "content", title: "画布菜单", content: <CanvasProjectMenu ctx={ctx} canvasScope={canvasScope} /> },
                    { id: "builtin:project-title", type: "content", title: "画布名称", content: <CanvasProjectTitle ctx={ctx} canvasScope={canvasScope} /> },
                    ...items,
                ];
            },
        },
    });
}

function CanvasProjectMenu({ ctx, canvasScope }: CanvasActionProps) {
    const [menuOpen, setMenuOpen] = useState(false);
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    useLayoutEffect(() => {
        const close = () => setMenuOpen(false);
        ctx.signal.addEventListener("abort", close, { once: true });
        return () => ctx.signal.removeEventListener("abort", close);
    }, [ctx.signal]);
    return <Popover
        open={menuOpen}
        onOpenChange={(open) => { if (!open || !ctx.signal.aborted && !canvasScope.signal.aborted) setMenuOpen(open); }}>
        <PopoverTrigger asChild>
            <button type="button" className="group grid size-9 shrink-0 place-items-center rounded-lg hover:bg-black/5 focus-visible:bg-black/5 dark:hover:bg-white/10 dark:focus-visible:bg-white/10" style={{ color: theme.node.text }} aria-label="打开画布菜单">
                <AppBrandMark className="col-start-1 row-start-1 size-5 group-hover:opacity-0 group-focus-visible:opacity-0 group-data-[state=open]:opacity-0" />
                <Menu aria-hidden="true" className="col-start-1 row-start-1 size-[18px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[state=open]:opacity-100" />
            </button>
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={4} aria-label="画布菜单" data-canvas-shortcuts-ignore className="z-[1000] w-auto max-w-[calc(100vw_-_16px)] rounded-xl border p-1.5 shadow-lg" style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border }}>
            <CanvasMenuContent target={{ location: "canvas.projectMenu" }} items={[]} onClose={() => setMenuOpen(false)} />
        </PopoverContent>
    </Popover>;
}

function CanvasProjectTitle({ ctx, canvasScope }: CanvasActionProps) {
    const projectId = canvasScope.projectId!;
    const project = useCanvasStore((state) => state.projects.find((item) => item.id === projectId));
    const saveFailed = useCanvasStore((state) => state.saveStatus[projectId] === "error");
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const title = useCanvasTitleEditor(projectId, project?.title, ctx.signal);
    if (!project) return null;
    return <span ref={title.titleRef} className="flex min-w-0 items-center gap-2">
        {title.editing ? <input
            {...title.inputProps}
            className="min-w-0 max-w-[280px] bg-transparent p-0 text-left text-sm leading-4 font-semibold tracking-normal outline-none"
            style={{ color: theme.node.text }}
        /> : <button
            type="button"
            {...title.buttonProps}
            className="max-w-[280px] cursor-text truncate text-left text-sm leading-4 font-semibold tracking-normal"
        >
            {title.displayTitle}
        </button>}
        {saveFailed ? <span role="status" className="shrink-0 text-xs opacity-60">未保存</span> : null}
    </span>;
}
