import { useEffect } from "react";

const spaceControlSelector = "button,[role=button],[role=switch],[role=tab],[role=checkbox],[role=radio],input[type=button],input[type=submit],input[type=checkbox],input[type=radio]";
const canvasLauncherSelector = "button:is([aria-expanded], [aria-haspopup], [data-canvas-action='builtin:config'], [data-canvas-action='builtin:zoom:shortcuts'], [data-canvas-action='builtin:extensions'])";
let pointerMode = false;
let pointerPosition: { x: number; y: number } | undefined;

export function getSpaceControl(target: Element | null) {
    return target?.closest(spaceControlSelector);
}

export function hasPointerFocus() {
    return pointerMode;
}

// Keep canvas launchers keyboard-operable while the mouse is still on the focused icon.
export function mayActivateSpaceControl(control: Element | null | undefined) {
    if (!control) return false;
    if (!pointerMode || control.matches("button[data-canvas-space-dismiss]")) return true;
    if (!control.closest("[data-workbench-canvas-controls]") || !control.matches(canvasLauncherSelector)
        || control.closest("[role=dialog],[role=alertdialog]")) return false;
    if (!pointerPosition) return control.matches(":hover");
    // A dialog can cover the launcher and leave :hover stale until the mouse moves again.
    const { x, y } = pointerPosition;
    const { left, right, top, bottom } = control.getBoundingClientRect();
    return x >= left && x < right && y >= top && y < bottom;
}

export function usePointerSpaceGuard() {
    useEffect(() => {
        const setPointerMode = (next: boolean) => {
            if (pointerMode === next) return;
            pointerMode = next;
            document.documentElement.toggleAttribute("data-workbench-pointer-mode", next);
        };
        const trackPointer = (event: PointerEvent) => { pointerPosition = { x: event.clientX, y: event.clientY }; };
        const onPointerDown = (event: PointerEvent) => { trackPointer(event); setPointerMode(true); };
        const onPointerOut = (event: PointerEvent) => { if (!event.relatedTarget) pointerPosition = undefined; };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Tab" || event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") setPointerMode(false);
        };
        const guard = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey
                || (event.code !== "Space" && event.key !== " ") || !(event.target instanceof Element)) return;
            const navigationLink = event.target.closest<HTMLAnchorElement>("a[href][data-workbench-space-link]");
            if (navigationLink) {
                if (pointerMode || !navigationLink.matches(":focus-visible")) return;
                event.preventDefault();
                if (event.type === "keydown" && !event.repeat) navigationLink.click();
                return;
            }
            if (!pointerMode) return;
            const control = getSpaceControl(event.target);
            if (!control) return;
            if (mayActivateSpaceControl(control)) return;
            if (event.target.closest("textarea,select,[contenteditable]:not([contenteditable='false']),[role='menu'],[role='listbox']")) return;
            event.preventDefault();
            event.stopPropagation();
        };
        window.addEventListener("pointerdown", onPointerDown, true);
        window.addEventListener("pointermove", trackPointer, true);
        window.addEventListener("pointerout", onPointerOut, true);
        window.addEventListener("keydown", onKeyDown, true);
        // The canvas handles Space at window capture first. Stop remaining button activation
        // before it reaches either a native button or a menu trigger's key handler.
        document.addEventListener("keydown", guard, true);
        document.addEventListener("keyup", guard, true);
        return () => {
            window.removeEventListener("pointerdown", onPointerDown, true);
            window.removeEventListener("pointermove", trackPointer, true);
            window.removeEventListener("pointerout", onPointerOut, true);
            pointerPosition = undefined;
            window.removeEventListener("keydown", onKeyDown, true);
            document.removeEventListener("keydown", guard, true);
            document.removeEventListener("keyup", guard, true);
            setPointerMode(false);
        };
    }, []);
}
