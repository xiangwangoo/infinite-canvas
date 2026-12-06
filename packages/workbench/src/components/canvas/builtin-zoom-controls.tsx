import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ChevronDown, Compass, Keyboard } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import type { PluginMenu, PluginMenuItemContentProps } from "@infinite-canvas/plugin-sdk";
import { menus } from "@infinite-canvas/plugin-sdk/builtin";
import { PluginError } from "@infinite-canvas/shared/plugins";
import type { CanvasSession } from "@workbench/lib/canvas/canvas-session";
import type { CanvasViewController } from "@workbench/lib/canvas/canvas-view";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { hostActions, hostContext } from "@workbench/lib/canvas/host-actions";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";

const zoomStep = 1.1;
const zoomPresets = [50, 100, 200] as const;
const shortcutBlocker = "input,textarea,select,[contenteditable]:not([contenteditable='false']),[data-canvas-no-zoom],[data-canvas-shortcuts-ignore],[role='dialog'],[role='alertdialog'],[role='menu'],[role='listbox']";

function zoomShortcut(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing || event.defaultPrevented) return;
    if (event.key === "+" || event.key === "=" || event.code === "NumpadAdd") return "in";
    if (event.key === "-" || event.code === "NumpadSubtract") return "out";
    if (!event.shiftKey && (event.key === "0" || event.code === "Numpad0")) return "fit";
}

function reportZoomError(error: unknown, signal: AbortSignal) {
    if (signal.aborted || error instanceof PluginError && ["PLUGIN_INACTIVE", "PLUGIN_SCOPE_CLOSED", "PLUGIN_PROJECT_CHANGED"].includes(error.code)) return;
    console.error("[canvas] viewport controls", error);
    toast.error("暂时无法调整画布视图，请重试。", workbenchMessageOptions.error);
}

function CanvasZoomScale({ ctx, canvas, theme, view, setZoom, fit }: PluginMenuItemContentProps & { view: CanvasViewController; setZoom: (scale: number) => void; fit: () => void }) {
    const snapshot = useSyncExternalStore(canvas.subscribe, canvas.getSnapshot);
    const scale = snapshot.viewport.k;
    const selectedNode = snapshot.selection.nodeIds[0];
    const percentage = Math.round(scale * 1000) / 10;
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<string | null>(null);
    const key = /Mac/i.test(navigator.platform) ? "⌘" : "Ctrl";
    const changeView = (action: () => void | Promise<void>) => {
        try {
            void Promise.resolve(action()).catch((error) => reportZoomError(error, ctx.signal));
            setDraft(null);
            setOpen(false);
        } catch (error) { reportZoomError(error, ctx.signal); }
    };
    const rowClass = "flex h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 text-left text-sm hover:bg-black/5 focus-visible:bg-black/5 dark:hover:bg-white/10 dark:focus-visible:bg-white/10 disabled:opacity-40";
    const action = (label: string, shortcut: string, run: () => void, disabled = false) => <button type="button" className={rowClass}
        onClick={() => changeView(run)} disabled={disabled}>
        <span>{label}</span><kbd className="whitespace-nowrap font-sans text-xs tabular-nums" style={{ color: theme.node.muted }}>{key} {shortcut}</kbd>
    </button>;
    return <Popover open={open} onOpenChange={(next) => { setOpen(next); setDraft(null); }}>
        <PopoverTrigger type="button" aria-label={`画布视图，缩放 ${percentage}%`} title="视图与缩放" data-canvas-no-zoom
            className="inline-flex h-8 min-w-14 items-center justify-center gap-1.5 rounded-lg px-2 text-xs tabular-nums hover:bg-black/5 dark:hover:bg-white/10"
            style={{ background: open ? theme.toolbar.activeBg : undefined, color: open ? theme.toolbar.activeText : theme.toolbar.item }}>
            视图 {percentage}% <ChevronDown className={`size-3.5 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent side="top" align="center" sideOffset={10} collisionPadding={12} aria-label="视图与缩放" data-canvas-no-zoom data-canvas-shortcuts-ignore
            className="workbench-dialog thin-scrollbar z-[1000] max-h-[min(520px,var(--radix-popover-content-available-height,65dvh))] w-56 overflow-y-auto overscroll-contain rounded-[14px] p-1.5 shadow-xl"
            style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}>
            <form className="mb-1.5 flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm" style={{ background: theme.toolbar.activeBg }}
                onSubmit={(event) => {
                    event.preventDefault();
                    const value = Number(draft ?? percentage);
                    if (Number.isFinite(value) && value > 0) changeView(() => setZoom(value / 100));
                }}>
                <input aria-label="自定义缩放百分比" inputMode="decimal" value={draft ?? percentage}
                    onFocus={(event) => event.currentTarget.select()}
                    onChange={(event) => setDraft(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-current tabular-nums outline-none" />
                <span aria-hidden="true" style={{ color: theme.node.muted }}>%</span>
            </form>
            {action("放大", "+", () => setZoom(scale * zoomStep), scale >= 5)}
            {action("缩小", "−", () => setZoom(scale / zoomStep), scale <= 0.05)}
            {action("适合屏幕", "0", fit)}
            <div role="separator" className="mx-2 my-1.5 border-t" style={{ borderColor: theme.toolbar.border }} />
            {zoomPresets.map((preset) => <button type="button" key={preset} className={rowClass}
                onClick={() => changeView(() => setZoom(preset / 100))}>缩放至{preset}%</button>)}
            <div role="separator" className="mx-2 my-1.5 border-t" style={{ borderColor: theme.toolbar.border }} />
            <button type="button" className={rowClass} onClick={() => changeView(() => { view.resetViewport(canvas); })}>重置视图</button>
            <button type="button" className={rowClass} disabled={!selectedNode}
                onClick={() => changeView(() => view.focusNode(selectedNode, ctx.signal, canvas))}>居中聚焦选中节点</button>
        </PopoverContent>
    </Popover>;
}

export function registerCanvasZoomControls(session: CanvasSession, view: CanvasViewController, getShortcutsOpen: () => boolean) {
    const signal = AbortSignal.any([session.signal, view.scope.signal]);
    signal.throwIfAborted();
    if (view.scope.projectId !== session.projectId) throw new PluginError("PLUGIN_PROJECT_CHANGED");
    const setZoom = (scale: number) => view.setZoom(scale, hostContext(session).canvas!);
    const fit = () => view.fitViewport(hostContext(session).canvas!);
    const Scale = (props: PluginMenuItemContentProps) => <CanvasZoomScale {...props} view={view} setZoom={setZoom} fit={fit} />;
    const menu: PluginMenu = {
        id: "builtin:canvas-zoom-controls",
        locations: ["canvas.zoomControls"],
        transform: ({ canvas, items }) => {
            if (signal.aborted || canvas.projectId !== session.projectId) return items;
            const { miniMapOpen } = view.getSnapshot();
            return [
                { id: "builtin:zoom:shortcuts", type: "action", title: "快捷键", active: getShortcutsOpen(), icon: <Keyboard className="size-4" />, run: () => hostActions.canvasOpenShortcuts() },
                { id: "builtin:zoom:scale", type: "content", title: "视图与缩放", Content: Scale },
                { id: "builtin:zoom:minimap", type: "action", title: miniMapOpen ? "关闭小地图" : "显示小地图", active: miniMapOpen, icon: <Compass className="size-4" />, run: () => view.setMiniMap(!view.getSnapshot().miniMapOpen) },
                ...items,
            ];
        },
    };
    const dispose = builtinPlugin.extensions.contribute(menus, { id: menu.id, value: menu });
    const onKeyDown = (event: KeyboardEvent) => {
        const action = zoomShortcut(event);
        if (!action || signal.aborted || getShortcutsOpen() ||
            (event.target instanceof Element && event.target.closest(shortcutBlocker))) return;
        event.preventDefault();
        try {
            if (action === "fit") fit();
            else {
                const scale = session.getSnapshot().viewport.k;
                setZoom(action === "in" ? scale * zoomStep : scale / zoomStep);
            }
        } catch (error) { reportZoomError(error, signal); }
    };
    window.addEventListener("keydown", onKeyDown, true);
    const release = () => {
        window.removeEventListener("keydown", onKeyDown, true);
        signal.removeEventListener("abort", release);
        dispose();
    };
    signal.addEventListener("abort", release, { once: true });
    if (signal.aborted) release();
    return release;
}
