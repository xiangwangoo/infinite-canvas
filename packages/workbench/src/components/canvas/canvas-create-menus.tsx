import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { FolderOpen, Upload } from "lucide-react";

import { canvasThemes } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { CanvasMenuContent } from "./canvas-menu-content";
import type { Position } from "@infinite-canvas/shared/canvas/schema/canvas";
import { type ConnectionHandle } from "@workbench/types/canvas";

export type PendingConnectionCreate = {
    connection: ConnectionHandle;
    position: Position;
    anchor: Position;
    fromHandle?: boolean;
};

export function ConnectionCreateMenu({ pending, onClose }: { pending: PendingConnectionCreate; onClose: () => void }) {
    return (
        <CanvasCreatePopup anchor={pending.anchor} besideAnchor={pending.fromHandle} label="引用该节点生成" onClose={onClose}>
            <CanvasMenuContent
                compact
                title="引用该节点生成"
                target={{ location: "canvas.connectionCreate", position: pending.position, alignLeft: pending.fromHandle, ...pending.connection }}
                items={[]}
                onClose={onClose}
            />
        </CanvasCreatePopup>
    );
}

type NodeCreateMenuProps = {
    position: Position;
    anchor: Position;
    onClose: () => void;
    onUpload: (position: Position) => void;
    onPickAsset: (position: Position) => void;
};

export function NodeCreateMenu({ position, anchor, onClose, onUpload, onPickAsset }: NodeCreateMenuProps) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const resourceRowClass = "flex min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1 text-left text-sm font-medium transition-colors hover:bg-black/5 focus-visible:bg-black/5 dark:hover:bg-white/10 dark:focus-visible:bg-white/10";
    return (
        <CanvasCreatePopup anchor={anchor} label="画布添加菜单" onClose={onClose}>
            <CanvasMenuContent compact title="添加节点" target={{ location: "canvas.create", position, extensions: false }} items={[]} onClose={onClose} />
            <CanvasMenuContent compact title="扩展节点与工具" target={{ location: "canvas.extensions", position }} items={[]} onClose={onClose} />
            <div className="mx-2.5 border-t" style={{ borderColor: theme.toolbar.border }} />
            <div>
                <div className="flex min-h-8 items-center px-2.5 text-xs font-medium" style={{ color: theme.node.muted }}>添加资源</div>
                <button type="button" className={resourceRowClass} onClick={() => { onClose(); onUpload(position); }}>
                    <Upload aria-hidden className="mx-0.5 size-4 shrink-0" style={{ color: theme.node.muted }} />
                    上传素材
                </button>
                <button type="button" className={resourceRowClass} onClick={() => { onClose(); onPickAsset(position); }}>
                    <FolderOpen aria-hidden className="mx-0.5 size-4 shrink-0" style={{ color: theme.node.muted }} />
                    从我的资产选择
                </button>
            </div>
        </CanvasCreatePopup>
    );
}

function CanvasCreatePopup({ anchor, besideAnchor, label, onClose, children }: { anchor: Position; besideAnchor?: boolean; label: string; onClose: () => void; children: ReactNode }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const menuRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState(anchor);

    useLayoutEffect(() => {
        const menu = menuRef.current;
        const frame = menu?.parentElement;
        if (!menu || !frame) return;
        const constrain = () => {
            const maxX = frame.clientWidth - menu.offsetWidth - 8;
            const nextX = besideAnchor ? (anchor.x + 16 <= maxX ? anchor.x + 16 : anchor.x - 16 - menu.offsetWidth) : anchor.x;
            const x = Math.max(8, Math.min(nextX, maxX));
            const y = Math.max(8, Math.min(anchor.y, frame.clientHeight - menu.offsetHeight - 8));
            setOffset((current) => current.x === x && current.y === y ? current : { x, y });
        };
        constrain();
        const observer = new ResizeObserver(constrain);
        observer.observe(frame);
        observer.observe(menu);
        return () => observer.disconnect();
    }, [anchor, besideAnchor]);

    useLayoutEffect(() => { menuRef.current?.focus({ preventScroll: true }); }, []);
    useEffect(() => {
        const handlePointerDown = (event: PointerEvent) => {
            if (event.target instanceof Node && !menuRef.current?.contains(event.target)) onClose();
        };
        document.addEventListener("pointerdown", handlePointerDown, true);
        return () => document.removeEventListener("pointerdown", handlePointerDown, true);
    }, [onClose]);

    return (
        <div
            ref={menuRef}
            className="absolute z-[120] grid w-[224px] max-w-[calc(100%-16px)] max-h-[min(420px,calc(100%-16px))] gap-1 overflow-x-hidden overflow-y-auto rounded-xl border p-1.5 shadow-lg outline-none thin-scrollbar"
            data-canvas-no-zoom
            role={besideAnchor ? "dialog" : "group"}
            aria-label={label}
            tabIndex={-1}
            style={{ left: offset.x, top: offset.y, background: theme.node.panel, borderColor: theme.node.stroke, color: theme.node.text }}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }}
        >
            {children}
        </div>
    );
}
