import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import { getSpaceControl, hasPointerFocus, mayActivateSpaceControl } from "@workbench/hooks/use-pointer-space-guard";
import { canvasGridStyle, canvasThemes, type CanvasBackgroundMode } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import type { ViewportTransform } from "@workbench/types/canvas";

type InfiniteCanvasProps = {
    containerRef: React.RefObject<HTMLDivElement | null>;
    viewport: ViewportTransform;
    tool: "select" | "pan";
    onToolChange?: (tool: "select" | "pan") => void;
    backgroundMode?: CanvasBackgroundMode;
    onViewportChange: (viewport: React.SetStateAction<ViewportTransform>) => void;
    onCanvasMouseDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
    onCanvasDeselect?: () => void;
    onCanvasDoubleClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
    onContextMenu?: (event: React.MouseEvent<HTMLDivElement>) => void;
    onDrop?: (event: React.DragEvent<HTMLDivElement>) => void;
    children: React.ReactNode;
};

const popupBoundary = "[role='dialog'],[role='alertdialog'],[role='menu'],[role='listbox']";
const navigationBoundary = "[data-canvas-no-zoom]," + popupBoundary;
const editingBoundary = "input,textarea,select,[role='textbox'],[contenteditable]:not([contenteditable='false']),[data-canvas-shortcuts-ignore]";

function isBackgroundMouseEvent(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target;
    return !event.defaultPrevented && target instanceof Element && event.currentTarget.contains(target)
        && !target.closest(`${navigationBoundary},[data-node-id],[data-connection-id],[data-connection-create-menu]`);
}

function zoomAt(viewport: ViewportTransform, x: number, y: number, scale: number): ViewportTransform {
    return {
        x: x - (x - viewport.x) * scale / viewport.k,
        y: y - (y - viewport.y) * scale / viewport.k,
        k: scale,
    };
}

export function InfiniteCanvas({ containerRef, viewport, tool, onToolChange, backgroundMode = "dots", onViewportChange, onCanvasMouseDown, onCanvasDeselect, onCanvasDoubleClick, onContextMenu, onDrop, children }: InfiniteCanvasProps) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const panState = useRef({
        isPanning: false,
        startX: 0,
        startY: 0,
        initialX: 0,
        initialY: 0,
        hasMoved: false,
        startedOnBackground: false,
    });
    const scaleRef = useRef(viewport.k);
    const frameRef = useRef<number | null>(null);
    const nextViewportRef = useRef<ViewportTransform | null>(null);
    const spaceHeld = useRef(false);
    const wheelCursorTimer = useRef<number | undefined>(undefined);
    const changeViewport = useRef(onViewportChange);
    const [isSpacePressed, setIsSpacePressed] = useState(false);
    const [isControlPressed, setIsControlPressed] = useState(false);
    const [isPanning, setIsPanning] = useState(false);
    const [isWheelPanning, setIsWheelPanning] = useState(false);

    useLayoutEffect(() => { changeViewport.current = onViewportChange; }, [onViewportChange]);

    useEffect(() => {
        scaleRef.current = viewport.k;
    }, [viewport.k]);

    useEffect(
        () => () => {
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
            window.clearTimeout(wheelCursorTimer.current);
        },
        [],
    );

    useEffect(() => {
        let pointer: { x: number; y: number } | undefined;
        const trackPointer = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
        const leaveWindow = (event: PointerEvent) => { if (!event.relatedTarget) pointer = undefined; };
        const pointerOnCanvas = () => {
            const target = pointer && document.elementFromPoint(pointer.x, pointer.y);
            return !!target && !!containerRef.current?.contains(target)
                && !target.closest(navigationBoundary + "," + editingBoundary + ",button,[role='button'],a,[data-connection-create-menu]");
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Control") setIsControlPressed(true);
            const key = event.key.toLowerCase();
            if (key === "v" || key === "h") {
                const target = event.target instanceof Element ? event.target : null;
                if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
                    || target?.closest(editingBoundary + "," + popupBoundary + ",[data-connection-create-menu]")) return;
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) onToolChange?.(key === "v" ? "select" : "pan");
                return;
            }
            if (event.code !== "Space" && event.key !== " ") return;
            if (!spaceHeld.current) {
                const target = event.target instanceof Element ? event.target : null;
                if (target?.closest("[data-canvas-native-scroll] textarea")) return;
                const control = getSpaceControl(target);
                const keyboardButton = mayActivateSpaceControl(control);
                if (event.repeat || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || target?.closest(popupBoundary) || keyboardButton) return;
                // The Agent or a prompt editor can retain focus when the mouse returns to the canvas.
                if (target?.closest(editingBoundary + "," + navigationBoundary) && !(control && hasPointerFocus()) && !pointerOnCanvas()) return;
                spaceHeld.current = true;
                setIsSpacePressed(true);
            }
            event.preventDefault();
            event.stopPropagation();
        };

        const handleKeyUp = (event: KeyboardEvent) => {
            if ((event.code === "Space" || event.key === " ") && spaceHeld.current) {
                event.preventDefault();
                event.stopPropagation();
                spaceHeld.current = false;
                setIsSpacePressed(false);
            }
            if (event.key === "Control") setIsControlPressed(false);
        };

        const handleBlur = () => {
            spaceHeld.current = false;
            setIsSpacePressed(false);
            setIsControlPressed(false);
            window.clearTimeout(wheelCursorTimer.current);
            setIsWheelPanning(false);
            panState.current.isPanning = false;
            setIsPanning(false);
            document.body.style.cursor = "";
        };

        const handleVisibility = () => { if (document.hidden) handleBlur(); };
        // Capture comes before the Agent/editor can stop key events from bubbling.
        window.addEventListener("keydown", handleKeyDown, true);
        window.addEventListener("keyup", handleKeyUp, true);
        window.addEventListener("pointermove", trackPointer, true);
        window.addEventListener("pointerdown", trackPointer, true);
        window.addEventListener("pointerout", leaveWindow, true);
        window.addEventListener("blur", handleBlur);
        document.addEventListener("visibilitychange", handleVisibility);
        return () => {
            window.removeEventListener("keydown", handleKeyDown, true);
            window.removeEventListener("keyup", handleKeyUp, true);
            window.removeEventListener("pointermove", trackPointer, true);
            window.removeEventListener("pointerdown", trackPointer, true);
            window.removeEventListener("pointerout", leaveWindow, true);
            window.removeEventListener("blur", handleBlur);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [containerRef, onToolChange]);

    const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target || !event.currentTarget.contains(target) || target.closest(navigationBoundary)) return;
        if (target?.closest("[data-connection-create-menu]")) return;
        const isBackgroundClick = !target?.closest("[data-node-id],[data-connection-id]");
        const spacePan = spaceHeld.current;
        const activeTool = spacePan ? "pan" : event.ctrlKey ? (tool === "select" ? "pan" : "select") : tool;
        const shouldPan = event.button === 1 || (event.button === 0 && activeTool === "pan" && (isBackgroundClick || spacePan));

        if (shouldPan) {
            if (spacePan && event.button === 0) event.stopPropagation();
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            panState.current = {
                isPanning: true,
                startX: event.clientX,
                startY: event.clientY,
                initialX: viewport.x,
                initialY: viewport.y,
                hasMoved: false,
                startedOnBackground: isBackgroundClick && !spacePan,
            };
            setIsPanning(true);
            document.body.style.cursor = "grabbing";
            return;
        }

        if (event.button === 0 && isBackgroundClick) {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            onCanvasMouseDown?.(event);
        }
    };

    useEffect(() => {
        const handlePointerMove = (event: PointerEvent) => {
            if (!panState.current.isPanning) return;

            const dx = event.clientX - panState.current.startX;
            const dy = event.clientY - panState.current.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                panState.current.hasMoved = true;
            }

            nextViewportRef.current = {
                x: panState.current.initialX + dx,
                y: panState.current.initialY + dy,
                k: scaleRef.current,
            };
            if (frameRef.current) return;
            frameRef.current = requestAnimationFrame(() => {
                frameRef.current = null;
                if (nextViewportRef.current) onViewportChange(nextViewportRef.current);
            });
        };

        const handlePointerUp = () => {
            if (!panState.current.isPanning) return;

            if (!panState.current.hasMoved && panState.current.startedOnBackground) {
                onCanvasDeselect?.();
            }
            panState.current.isPanning = false;
            setIsPanning(false);
            document.body.style.cursor = "";
        };

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("pointercancel", handlePointerUp);
        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("pointercancel", handlePointerUp);
            document.body.style.cursor = "";
        };
    }, [onCanvasDeselect, onViewportChange]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let frame: number | null = null;
        let updates: Array<(view: ViewportTransform) => ViewportTransform> = [];
        const enqueue = (update: (view: ViewportTransform) => ViewportTransform) => {
            updates.push(update);
            if (frame !== null) return;
            frame = requestAnimationFrame(() => {
                const batch = updates;
                updates = [];
                frame = null;
                changeViewport.current((view) => batch.reduce((current, apply) => apply(current), view));
            });
        };
        const clearWheelCursor = () => {
            window.clearTimeout(wheelCursorTimer.current);
            setIsWheelPanning(false);
        };
        const handleWheel = (event: WheelEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target || !container.contains(target)) return;
            const blocker = target.closest(navigationBoundary);
            if (blocker && !blocker.matches("video[data-canvas-video]")) return;
            const unitY = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
            const delta = event.deltaY * unitY;
            if (!event.ctrlKey && !event.metaKey) {
                const isHand = tool === "pan" || spaceHeld.current;
                const unitX = event.deltaMode === 2 ? container.clientWidth : unitY;
                const naturalX = event.deltaX * unitX;
                const textScroll = Boolean(target.closest("[data-canvas-native-scroll]"));
                if (textScroll && (!isHand || Math.abs(naturalX) <= Math.abs(delta))) {
                    clearWheelCursor();
                    return;
                }
                const dx = naturalX || (isHand && event.shiftKey ? delta : 0);
                const dy = textScroll || (isHand && event.shiftKey) ? 0 : delta;
                if (!dx && !dy) return;
                event.preventDefault();
                setIsWheelPanning(true);
                window.clearTimeout(wheelCursorTimer.current);
                // The wheel has no end event; keep the cursor steady between gesture frames.
                wheelCursorTimer.current = window.setTimeout(clearWheelCursor, 200);
                enqueue((view) => ({ ...view, x: view.x - dx, y: view.y - dy }));
                return;
            }
            clearWheelCursor();
            event.preventDefault();
            if (!delta) return;
            const { left, top } = container.getBoundingClientRect();
            const x = event.clientX - left;
            const y = event.clientY - top;
            const multiplier = Math.pow(1.1, -delta / 100);
            enqueue((view) => zoomAt(view, x, y, Math.min(5, Math.max(0.05, view.k * multiplier))));
        };
        window.addEventListener("wheel", handleWheel, { capture: true, passive: false });
        return () => {
            window.removeEventListener("wheel", handleWheel, true);
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, [containerRef, tool]);

    const activeTool = isSpacePressed ? "pan" : isControlPressed ? (tool === "select" ? "pan" : "select") : tool;
    const cursor = isPanning ? "grabbing" : isWheelPanning || activeTool === "pan" ? "grab" : undefined;

    return (
        <div
            ref={containerRef}
            data-canvas-wheel-surface
            className="relative h-full w-full select-none overflow-hidden overscroll-x-none"
            style={{ background: theme.canvas.background, cursor }}
            onPointerDownCapture={(event) => { if (spaceHeld.current && event.button === 0) handlePointerDown(event); }}
            onPointerDown={handlePointerDown}
            onDoubleClick={(event) => { if (isBackgroundMouseEvent(event)) onCanvasDoubleClick?.(event); }}
            onContextMenu={(event) => { if (isBackgroundMouseEvent(event)) onContextMenu?.(event); }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
        >
            <CanvasGrid viewport={viewport} mode={backgroundMode} />
            <div
                className="absolute origin-top-left"
                style={{
                    transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.k})`,
                }}
            >
                {children}
            </div>
        </div>
    );
}

function CanvasGrid({ viewport, mode }: { viewport: ViewportTransform; mode: CanvasBackgroundMode }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    if (mode === "blank") return null;

    return <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={canvasGridStyle(theme.canvas.dot, viewport)} />;
}
