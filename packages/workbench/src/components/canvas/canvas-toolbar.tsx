import { CanvasMenuContent } from "./canvas-menu-content";
import { CanvasToolbarContent } from "./canvas-toolbar-content";
import { AgentPanel } from "@workbench/components/agent/agent-panel";
import { useCallback, useEffect, useRef, useState } from "react";

import { canvasThemes } from "@workbench/lib/canvas-theme";
import type { CanvasSession } from "@workbench/lib/canvas/canvas-session";
import type { CanvasViewController } from "@workbench/lib/canvas/canvas-view";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { isHistoryShortcutAction, useCanvasToolbar, type CanvasToolbarPanel } from "@workbench/components/canvas/use-canvas-toolbar";

const primaryActions = (id: string) => !isHistoryShortcutAction(id) && id !== "create:group";

export function CanvasToolbar({ session, view, canvasWidth }: { session: CanvasSession; view: CanvasViewController; canvasWidth: number }) {
    const rootRef = useRef<HTMLDivElement>(null);
    const colorTheme = useThemeStore((state) => state.theme);
    const theme = canvasThemes[colorTheme];
    const [panel, setPanel] = useState<CanvasToolbarPanel>(null);
    const panelRef = useRef<CanvasToolbarPanel>(null);
    const [panelX, setPanelX] = useState(0);
    const setToolbarPanel = useCallback((next: CanvasToolbarPanel) => {
        if (next && view.scope.signal.aborted) return;
        panelRef.current = next;
        if (next === "extensions") setPanelX(getPanelX(rootRef.current, "builtin:extensions"));
        setPanel(next);
    }, [view]);
    useCanvasToolbar(session, view, () => panelRef.current, setToolbarPanel);
    const dockStyle = { background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.toolbar.item, boxShadow: colorTheme === "dark" ? "0 18px 45px rgba(0,0,0,.32)" : "0 16px 40px rgba(28,25,23,.12)" };

    useEffect(() => {
        if (!panel) return;
        const handlePointerDown = (event: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
                setToolbarPanel(null);
            }
        };
        document.addEventListener("pointerdown", handlePointerDown, true);
        return () => document.removeEventListener("pointerdown", handlePointerDown, true);
    }, [panel, setToolbarPanel]);

    return (
        <div ref={rootRef} className="pointer-events-none absolute z-[70] flex justify-center" style={{ left: 16, right: 16, bottom: canvasWidth < 920 ? 84 : 20 }} data-canvas-bottom-toolbar>
            <div className="thin-scrollbar pointer-events-auto flex h-14 max-w-full items-center gap-1 overflow-x-auto rounded-xl border px-2 shadow-lg backdrop-blur [&>*]:shrink-0" style={dockStyle}>
                <CanvasToolbarContent target={{ location: "canvas.toolbar" }} items={[]} showLabels={false} filterItem={primaryActions} />
            </div>

            {panel === "extensions" ? (
                <div
                    className="thin-scrollbar pointer-events-auto absolute bottom-[72px] z-30 max-h-[50vh] w-[240px] -translate-x-1/2 overflow-y-auto rounded-xl border p-2 shadow-xl backdrop-blur"
                    style={{ left: panelX || "50%", background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.toolbar.item }}
                >
                    <CanvasMenuContent
                        title="扩展节点与工具"
                        target={{ location: "canvas.extensions" }}
                        items={[]}
                        onClose={() => setToolbarPanel(null)}
                    />
                </div>
            ) : null}

            <div className="pointer-events-auto absolute right-1 flex h-14 items-center rounded-xl border px-2 shadow-lg backdrop-blur"
                style={{ ...dockStyle, bottom: canvasWidth < 920 ? -64 : 0 }} data-canvas-no-zoom
                onMouseDown={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}>
                <AgentPanel />
            </div>
        </div>
    );
}

function getPanelX(root: HTMLDivElement | null, id: string) {
    const target = root?.querySelector<HTMLElement>(`[data-canvas-action="${id}"]`);
    if (!root || !target) return 0;
    const box = target.getBoundingClientRect();
    return box.left - root.getBoundingClientRect().left + box.width / 2;
}
