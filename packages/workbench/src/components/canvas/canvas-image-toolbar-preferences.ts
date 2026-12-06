import type { CanvasNodeToolbarItem } from "@infinite-canvas/plugin-sdk";

export type ImageToolbarPreferences = {
    /**
     * 按贡献 ID 保存用户选择，暂时不可用的工具仍保留选择。
     */
    visibility: Record<string, boolean>;
    /**
     * 是否在按钮旁显示文字。
     */
    showLabels: boolean;
    imageOrder?: string[];
};

export const IMAGE_TOOLBAR_PREFERENCES_KEY = "canvas-image-toolbar-preferences";

export function isImageToolbarToolVisible(tool: Pick<CanvasNodeToolbarItem, "id" | "defaultVisible">, visibility: Record<string, boolean>) {
    return visibility[tool.id] ?? (tool.defaultVisible !== false);
}

export function orderImageToolbarTools<T extends { id: string }>(tools: T[], order: string[] = []) {
    const ranks = new Map(order.map((id, index) => [id, index]));
    return [...tools].sort((a, b) => (ranks.get(a.id) ?? order.length) - (ranks.get(b.id) ?? order.length));
}

export function moveImageToolbarTool(order: string[], availableIds: string[], visibleIds: string[], source: string, target: string) {
    const from = visibleIds.indexOf(source);
    const to = visibleIds.indexOf(target);
    if (from === -1 || to === -1 || from === to) return order;
    const visible = new Set(visibleIds);
    const moved = [...visibleIds];
    moved.splice(to, 0, moved.splice(from, 1)[0]!);
    return [...new Set([...order, ...availableIds])].map((id) => visible.has(id) ? moved.shift()! : id);
}
