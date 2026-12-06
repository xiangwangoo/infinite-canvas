import type { ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const CANVAS_SIDE_PANEL_MOTION_MS = 500;
export const CANVAS_PREVIEW_LEAVE_MS = 420;
export const CANVAS_SIDE_PANEL_MIN_WIDTH = 220;
export const CANVAS_SIDE_PANEL_MAX_WIDTH = 480;
export const CANVAS_SIDE_PANEL_DEFAULT_WIDTH = 280;

export type CanvasNodeViewMode = "list" | "grid";

export function canvasPreviewAnchor(id: string, element: HTMLElement) {
    const row = element.getBoundingClientRect();
    const panel = element.closest("[data-canvas-side-drawer]")?.getBoundingClientRect();
    return { id, y: Math.round(row.top + row.height / 2 - (panel?.top ?? 0)) };
}

type CanvasSidePanelStore = {
    selectedTab: string;
    assetLightboxId: string | null;
    nodeLightbox: ReadonlyCanvasNode | null;
    previewAnchor: { id: string; y: number } | null;
    width: number;
    panelOpen: boolean;
    panelMounted: boolean;
    panelClosing: boolean;
    nodeViewMode: CanvasNodeViewMode;
    setWidth: (width: number) => void;
    setNodeViewMode: (mode: CanvasNodeViewMode) => void;
    openPanel: () => void;
    closePanel: () => void;
    togglePanel: () => void;
};

export const useCanvasSidePanelStore = create<CanvasSidePanelStore>()(persist((set, get) => ({
    selectedTab: "builtin:canvas",
    assetLightboxId: null,
    nodeLightbox: null,
    previewAnchor: null,
    width: CANVAS_SIDE_PANEL_DEFAULT_WIDTH,
    panelOpen: false,
    panelMounted: false,
    panelClosing: false,
    nodeViewMode: "list",
    setWidth: (width) => set({ width }),
    setNodeViewMode: (nodeViewMode) => set({ nodeViewMode }),
    openPanel: () => set({ panelOpen: true, panelMounted: true, panelClosing: false }),
    closePanel: () => {
        if (!get().panelMounted || get().panelClosing) return;
        set({ panelOpen: false, panelClosing: true });
        setTimeout(() => {
            if (get().panelClosing) set({ panelMounted: false, panelClosing: false });
        }, CANVAS_SIDE_PANEL_MOTION_MS);
    },
    togglePanel: () => (get().panelOpen ? get().closePanel() : get().openPanel()),
}), {
    name: "infinite-canvas:canvas_side_panel_v2",
    partialize: ({ width }) => ({ width }),
    merge: (persisted, current) => {
        const width = (persisted as { width?: unknown } | undefined)?.width;
        return { ...current, ...(typeof width === "number" && Number.isFinite(width) ? { width } : {}) };
    },
}));
