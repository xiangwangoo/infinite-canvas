import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent } from "react";
import { canvasDisplayTitle } from "@workbench/lib/canvas/canvas-display-title";
import { useCanvasProjectActions } from "./use-canvas-project-actions";

export function useCanvasTitleEditor(projectId: string, title?: string, signal?: AbortSignal, disabled = false) {
    const { scope, renameProject } = useCanvasProjectActions(`canvas-title:${projectId}`, signal);
    const displayTitle = canvasDisplayTitle(title);
    const titleRef = useRef<HTMLSpanElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const edit = useRef<{ title: string; original: string; pending: boolean } | null>(null);
    const [draft, setDraft] = useState<string | null>(null);
    const editing = draft !== null && !disabled;
    const cancel = useCallback(() => {
        edit.current = null;
        setDraft(null);
    }, []);
    const start = () => {
        if (disabled || signal?.aborted || edit.current) return;
        edit.current = { title: displayTitle, original: displayTitle, pending: false };
        setDraft(displayTitle);
    };

    useLayoutEffect(() => {
        if (!editing) return;
        inputRef.current?.focus({ preventScroll: true });
        inputRef.current?.select();
    }, [editing]);
    useEffect(() => { if (disabled) cancel(); }, [disabled, cancel]);
    const finish = useCallback(async () => {
        const record = edit.current;
        if (!record || record.pending || disabled || signal?.aborted) return;
        const name = record.title.trim();
        if (!name || name === record.original) { cancel(); return; }
        record.pending = true;
        const saved = await renameProject(projectId, name);
        if (edit.current !== record || signal?.aborted || scope?.signal.aborted) return;
        record.pending = false;
        if (saved) cancel();
    }, [cancel, disabled, projectId, renameProject, scope, signal]);

    useEffect(() => {
        if (!editing) return;
        const saveOutside = (event: PointerEvent) => {
            if (!titleRef.current?.contains(event.target as Node)) void finish();
        };
        document.addEventListener("pointerdown", saveOutside, true);
        return () => document.removeEventListener("pointerdown", saveOutside, true);
    }, [editing, finish]);

    return {
        displayTitle, titleRef, inputRef, editing, start,
        isEditing: () => edit.current !== null,
        inputProps: {
            ref: inputRef,
            "aria-label": "画布名称",
            value: draft ?? "",
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
                if (!edit.current || signal?.aborted) return;
                edit.current = { ...edit.current, title: event.target.value, pending: false };
                setDraft(event.target.value);
            },
            onBlur: () => { void finish(); },
            onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
                if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
                event.preventDefault();
                event.stopPropagation();
                if (event.key === "Enter") void finish();
                else cancel();
            },
        },
        buttonProps: {
            onDoubleClick: start,
            onClick: (event: MouseEvent<HTMLButtonElement>) => { if (event.detail === 0) start(); },
            title: "双击修改画布名称",
        },
    };
}
