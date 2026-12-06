import { useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { PanelsTopLeft } from "lucide-react";
import { canvasSideTabs } from "@infinite-canvas/plugin-sdk/builtin";
import type { PluginCanvasSideTab } from "@infinite-canvas/plugin-sdk";
import type { RegisteredContribution, ScopeBinding } from "@infinite-canvas/plugin-sdk/runtime";
import type { PluginScope } from "@infinite-canvas/plugin-sdk/scope";
import { UserStatusActions } from "@workbench/components/layout/user-status-actions";
import { PluginBoundary } from "@workbench/components/plugins/plugin-contributions";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import type { CanvasViewController } from "@workbench/lib/canvas/canvas-view";
import { createCanvasSideTabScope, resolveCanvasSideTabs } from "@workbench/lib/plugins/canvas-side-tabs";
import { getPluginContributions } from "@workbench/lib/plugins/runtime";
import { CANVAS_SIDE_PANEL_MAX_WIDTH, CANVAS_SIDE_PANEL_MIN_WIDTH, CANVAS_SIDE_PANEL_MOTION_MS, useCanvasSidePanelStore } from "@workbench/stores/use-canvas-side-panel-store";
import { usePluginStore } from "@workbench/stores/use-plugin-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { registerBuiltinSideTabs } from "./builtin-side-tabs";

registerBuiltinSideTabs();

const PANEL_MOTION_SECONDS = CANVAS_SIDE_PANEL_MOTION_MS / 1000;
const PANEL_EASE = [0.22, 1, 0.36, 1] as const;

export function CanvasSidePanel({ view }: { view: CanvasViewController }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const selectedTab = useCanvasSidePanelStore((state) => state.selectedTab);
    const width = useCanvasSidePanelStore((state) => state.width);
    const panelOpen = useCanvasSidePanelStore((state) => state.panelOpen);
    const panelMounted = useCanvasSidePanelStore((state) => state.panelMounted);
    const panelClosing = useCanvasSidePanelStore((state) => state.panelClosing);
    const setWidth = useCanvasSidePanelStore((state) => state.setWidth);
    const [resizing, setResizing] = useState(false);
    const resizeCleanup = useRef<(() => void) | null>(null);
    const viewId = useId();
    usePluginStore((state) => state.revision);
    const { tabs, activeId } = resolveCanvasSideTabs(selectedTab);
    const selectedEntry = tabs.find(({ entry }) => entry.id === activeId)?.entry;
    const [active, setActive] = useState<{ owner: CanvasViewController; entry: RegisteredContribution<PluginCanvasSideTab>; scope: PluginScope; binding: ScopeBinding } | null>(null);
    useLayoutEffect(() => {
        if (!activeId) return;
        if (useCanvasSidePanelStore.getState().selectedTab !== activeId) useCanvasSidePanelStore.setState({ selectedTab: activeId });
        let scope: PluginScope | undefined;
        const sync = () => {
            const state = useCanvasSidePanelStore.getState();
            if (!state.panelOpen || state.selectedTab !== activeId || view.scope.signal.aborted || selectedEntry!.signal.aborted || (scope && !scope.signal.aborted)) return;
            scope = createCanvasSideTabScope(activeId, view.scope.signal, selectedEntry!.signal);
            const binding: ScopeBinding = { ...view.scope, kind: "view", viewId, signal: scope.signal };
            setActive({ owner: view, entry: selectedEntry!, scope, binding });
        };
        const unsubscribe = useCanvasSidePanelStore.subscribe(sync);
        sync();
        return () => {
            unsubscribe();
            scope?.cancel();
            void scope?.close().catch((error) => console.error("[plugins] canvas side tab cleanup failed", error));
        };
    }, [activeId, selectedEntry, selectedTab, view, viewId]);
    useLayoutEffect(() => {
        const cancel = () => {
            resizeCleanup.current?.();
            useCanvasSidePanelStore.setState({ selectedTab: "builtin:canvas" });
        };
        view.scope.signal.addEventListener("abort", cancel, { once: true });
        return () => { view.scope.signal.removeEventListener("abort", cancel); cancel(); };
    }, [view]);
    const current = panelOpen && active?.owner === view && active.entry === selectedEntry && !active.scope.signal.aborted ? getPluginContributions(canvasSideTabs, active.binding, active.scope).find(({ entry }) => entry.id === activeId) : undefined;
    const contentView = useMemo(() => current ? view.bind(current.ctx, current.entry.id) : null, [current?.ctx, current?.entry, view]);
    const Content = current?.item.Content;
    const startResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
        event.preventDefault();
        resizeCleanup.current?.();
        const startX = event.clientX;
        const startWidth = width;
        const onMove = (moveEvent: PointerEvent) => {
            setWidth(Math.min(CANVAS_SIDE_PANEL_MAX_WIDTH, Math.max(CANVAS_SIDE_PANEL_MIN_WIDTH, startWidth + moveEvent.clientX - startX)));
        };
        const release = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", release);
            resizeCleanup.current = null;
            setResizing(false);
        };
        resizeCleanup.current = release;
        setResizing(true);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", release);
    };

    const panelId = `canvas-side-${viewId}`;
    const activeTitle = tabs.find(({ entry }) => entry.id === activeId)?.item.title;
    return <>
        <nav aria-label="画布侧边栏" data-canvas-side-rail data-canvas-shortcuts-ignore
            className="relative z-[61] flex w-14 shrink-0 flex-col items-center gap-1.5 overflow-auto border-r px-1 pb-2"
            style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}>
            <div className="relative flex h-[var(--canvas-header-height)] w-full shrink-0 items-center justify-center after:absolute after:bottom-0 after:h-px after:w-5 after:bg-current after:opacity-15">
                <UserStatusActions variant="canvas" region="canvas-leading" canvasScope={view.scope} projectMenu="only" />
            </div>
            {tabs.map(({ item, entry }) => {
                const expanded = panelOpen && activeId === entry.id;
                return <button key={entry.id} type="button" aria-label={item.title} title={item.title} aria-expanded={expanded} aria-controls={panelMounted ? panelId : undefined} data-sidebar-selected={expanded ? "" : undefined}
                    className="flex min-h-[58px] w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg px-0.5 py-1.5 text-[10px] leading-tight text-muted-foreground transition-colors hover:bg-foreground/[0.045] hover:text-foreground"
                    onClick={() => {
                        const store = useCanvasSidePanelStore.getState();
                        if (expanded) store.closePanel();
                        else { useCanvasSidePanelStore.setState({ selectedTab: entry.id }); store.openPanel(); }
                    }}>
                    <span className="grid size-5 shrink-0 place-items-center [&>svg]:size-[18px]">{item.icon ?? <PanelsTopLeft className="size-[18px]" aria-hidden="true" />}</span>
                    <span className="w-full truncate text-center">{item.title}</span>
                </button>;
            })}
        </nav>
        {panelMounted && <motion.div className="relative z-[60] flex h-full shrink-0" initial={{ width: 0, opacity: 0 }} animate={{ width: panelOpen ? width + 1 : 0, opacity: panelOpen ? 1 : 0 }} transition={{ duration: resizing ? 0 : PANEL_MOTION_SECONDS, ease: PANEL_EASE }} style={{ overflow: "clip", maxWidth: "calc(100dvw - 132px)", pointerEvents: panelClosing ? "none" : undefined }} inert={!panelOpen}>
        <motion.aside id={panelId} aria-label={activeTitle} data-canvas-side-drawer className="relative flex h-full shrink-0 flex-col overflow-hidden border-r" initial={{ x: -48 }} animate={{ x: panelClosing ? -28 : 0 }} transition={{ duration: resizing ? 0 : PANEL_MOTION_SECONDS, ease: PANEL_EASE }} style={{ width, maxWidth: "calc(100dvw - 132px)", background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }} data-canvas-no-zoom>
            <h2 className="px-3 pb-1 pt-3 text-sm font-semibold">{activeTitle}</h2>
            <div className="mt-2 min-h-0 flex-1 overflow-hidden">
                {Content && current && contentView ? <PluginBoundary key={`${current.entry.id}:${current.entry.instanceId}`} pluginId={current.ctx.id} contributionId={`${current.entry.point}/${current.entry.id}`} callbackName="Content" resetKey={current.ctx}><Content ctx={current.ctx} view={contentView} /></PluginBoundary> : null}
            </div>
            <button type="button" className="absolute inset-y-0 right-0 z-40 w-4 translate-x-1/2 cursor-col-resize" onPointerDown={startResize} aria-label="调整左侧面板宽度" />
        </motion.aside>
    </motion.div>}
    </>;
}
