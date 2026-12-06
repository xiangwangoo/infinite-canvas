import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { CanvasSession } from "@workbench/lib/canvas/canvas-session";
import type { CanvasViewController } from "@workbench/lib/canvas/canvas-view";
import { bindHostActions } from "@workbench/lib/canvas/host-actions";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { CanvasMenuContent } from "./canvas-menu-content";
import { isHistoryShortcutAction } from "./use-canvas-toolbar";
import { CanvasTopBar } from "./canvas-top-bar";
import { CanvasZoomControls } from "./canvas-zoom-controls";

const shortcutGroups = [
    { title: "选择与编组", entries: [
        { keys: ["拖动"], action: "框选节点" },
        { keys: ["Shift / Cmd", "点击"], action: "追加选择" },
        { keys: ["Ctrl / Cmd", "A"], action: "全选节点" },
        { keys: ["Ctrl / Cmd", "G"], action: "将选中节点打组" },
        { keys: ["Ctrl / Cmd", "Shift", "G"], action: "解组" },
    ] },
    { title: "缩放", entries: [
        { keys: ["Ctrl / Cmd", "滚动"], action: "缩放画布" },
        { keys: ["Ctrl / Cmd", "+ / −"], action: "放大或缩小画布" },
        { keys: ["Ctrl / Cmd", "0"], action: "适合屏幕" },
    ] },
    { title: "移动画布", entries: [
        { keys: ["V"], action: "切换到移动工具（拖素材）" },
        { keys: ["H"], action: "切换到抓手工具（拖画布）" },
        { keys: ["Space", "拖动"], action: "临时切换抓手，松开恢复原工具" },
        { keys: ["滚动 / 横滑"], action: "上下或左右平移画布" },
        { keys: ["Ctrl", "拖动"], action: "临时切换移动 / 抓手" },
    ] },
    { title: "编辑与导入", entries: [
        { keys: ["Ctrl / Cmd", "C / V"], action: "复制 / 粘贴节点或素材" },
        { keys: ["Ctrl / Cmd", "Y"], action: "重做（备用）" },
        { keys: ["Delete / Backspace"], action: "删除选中" },
        { keys: ["Esc"], action: "取消选择或关闭浮层" },
        { keys: ["拖入文件"], action: "上传图片、视频、音频" },
    ] },
];

export function CanvasChrome({ session, view, canvasRef, canvasWidth }: { session: CanvasSession; view: CanvasViewController; canvasRef: RefObject<HTMLDivElement | null>; canvasWidth: number }) {
    const [open, setOpen] = useState(false);
    const opener = useRef<HTMLElement | null>(null);
    const themeName = useThemeStore((state) => state.theme);
    const theme = canvasThemes[themeName];
    const headingColor = themeName === "dark" ? "#76c8db" : "#076b82";
    const bottom = canvasWidth < 920 ? 154 : 90;
    const columns = canvasWidth < 600 ? 1 : canvasWidth < 1050 ? 2 : 4;
    useLayoutEffect(() => bindHostActions(session, { canvasOpenShortcuts: () => setOpen(true) }), [session]);

    return <>
        <CanvasTopBar view={view} />
        <CanvasZoomControls session={session} view={view} shortcutsOpen={open} />
        <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Portal container={canvasRef.current?.parentElement}>
                <Dialog.Content aria-describedby={undefined} data-canvas-no-zoom data-canvas-shortcuts-panel
                    onOpenAutoFocus={(event) => {
                        const focused = document.activeElement;
                        opener.current = focused instanceof HTMLElement && focused.matches('[data-canvas-action="builtin:zoom:shortcuts"]') ? focused : null;
                        if (!opener.current && event.currentTarget instanceof HTMLElement) {
                            event.preventDefault();
                            event.currentTarget.focus({ preventScroll: true });
                        }
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
                    }}
                    className="workbench-dialog absolute left-1/2 z-[1000] flex -translate-x-1/2 flex-col rounded-2xl border bg-(--workbench-elevated-panel) text-(--workbench-elevated-text) outline-none"
                    style={{ bottom, width: "min(1120px, calc(100% - 32px))", maxHeight: `calc(100% - ${bottom + 12}px)`, borderColor: theme.node.stroke }}>
                    <div className="flex h-11 shrink-0 items-center justify-between border-b px-4" style={{ borderColor: theme.node.stroke }}>
                        <Dialog.Title className="text-sm font-semibold">快捷键</Dialog.Title>
                        <Dialog.Close data-canvas-space-dismiss aria-label="关闭" className="grid size-8 cursor-pointer place-items-center rounded-md text-current/60 hover:bg-muted hover:text-current">
                            <X aria-hidden className="size-4" />
                        </Dialog.Close>
                    </div>
                    <div className="thin-scrollbar grid min-h-0 overflow-y-auto" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                        {shortcutGroups.map(({ title, entries }, index) => <section key={title} className="px-4 pt-3.5 pb-4"
                            style={{ borderInlineStart: index % columns ? `1px solid ${theme.node.stroke}` : undefined, borderTop: index >= columns ? `1px solid ${theme.node.stroke}` : undefined }}>
                            <h3 className="mb-2 text-xs font-semibold" style={{ color: headingColor }}>{title}</h3>
                            {title === "选择与编组" ? <CanvasMenuContent target={{ location: "canvas.toolbar" }} items={[]} compact filterItem={(id) => id === "create:group"} onClose={() => setOpen(false)} /> : null}
                            {title === "编辑与导入" ? <CanvasMenuContent target={{ location: "canvas.toolbar" }} items={[]} compact filterItem={isHistoryShortcutAction} onClose={() => setOpen(false)} /> : null}
                            <dl>{entries.map(({ keys, action }) => <div key={action} className="flex min-h-[34px] items-center justify-between gap-3 py-[3px]">
                                <dt className="min-w-0 text-xs" style={{ color: theme.node.muted }}>{action}</dt>
                                <dd className="flex shrink-0 items-center gap-1">{keys.map((key, position) =>
                                    <span key={key} className="flex items-center gap-1">
                                        {position > 0 ? <span className="text-xs opacity-40">+</span> : null}
                                        <kbd className="rounded-md border px-1.5 py-1 text-center font-sans text-xs leading-none whitespace-nowrap"
                                            style={{ borderColor: theme.node.stroke, background: theme.toolbar.panel, color: theme.node.text }}>{key}</kbd>
                                    </span>
                                )}</dd>
                            </div>)}</dl>
                        </section>)}
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    </>;
}
