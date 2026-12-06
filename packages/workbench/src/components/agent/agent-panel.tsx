import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEventHandler, type ReactNode } from "react";
import { motion } from "motion/react";
import { useMatch } from "react-router-dom";

import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@infinite-canvas/plugin-sdk/ui/tooltip";
import { History, MessageSquare, Minus, Plus, Sparkles } from "lucide-react";
import { AgentChat } from "./agent-chat";
import { AgentHistoryView } from "./agent-history-view";
import { AgentPanelTabs } from "./agent-panel-tabs";
import { useAgentChatStore } from "@workbench/stores/use-agent-chat-store";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { CANVAS_AGENT_PANEL_MOTION_MS, useAgentStore } from "@workbench/stores/use-agent-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import "./agent-panel.css";

const PANEL_MOTION_SECONDS = CANVAS_AGENT_PANEL_MOTION_MS / 1000;

export function AgentPanel() {
    const projectId = useMatch("/canvas/:id")?.params.id;
    const activeTab = useAgentStore((state) => state.activeTab);
    const busy = useAgentStore((state) => Boolean(state.runningThreadId));
    const historyReady = useAgentChatStore((state) => state.ready && !state.storageError);
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const panelId = useId();
    const launcherRef = useRef<HTMLButtonElement>(null);
    const width = useAgentStore((state) => state.width);
    const [resizing, setResizing] = useState(false);
    const panelOpen = useAgentStore((state) => state.panelOpen);
    const panelClosing = useAgentStore((state) => state.panelClosing);
    const setAgentState = useAgentStore((state) => state.setAgentState);
    // 进入或切换画布时收起助手面板，不在打开画布后自动占住右侧空间。
    useEffect(() => {
        if (useAgentStore.getState().panelOpen) useAgentStore.getState().closePanel();
    }, [projectId]);
    const startResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = width;
        const onMove = (moveEvent: PointerEvent) => {
            setAgentState({ width: Math.min(760, window.innerWidth - 24, Math.max(360, startWidth + startX - moveEvent.clientX)) });
        };
        const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            setResizing(false);
        };
        setResizing(true);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
    };

    if (!projectId) return null;
    return (
        <div data-canvas-agent className="pointer-events-none flex shrink-0 items-center">
            <Button
                ref={launcherRef}
                type="button"
                variant="ghost"
                className="agent-launcher pointer-events-auto h-8 gap-1.5 rounded-lg px-1.5 text-xs"
                style={{ background: panelOpen ? theme.toolbar.activeBg : undefined, color: theme.node.text }}
                aria-label="创作 Agent"
                aria-expanded={panelOpen}
                aria-controls={panelId}
                data-canvas-shortcuts-ignore
                onClick={(event) => {
                    useAgentStore.getState().togglePanel();
                    if (!panelOpen && event.detail === 0) requestAnimationFrame(() => document.getElementById(panelId)?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus());
                }}
            >
                <span className="hidden min-[420px]:inline">创作 Agent</span>
                <span aria-hidden="true" className="agent-launcher-orb grid size-6 place-items-center rounded-full bg-gradient-to-br from-violet-400 to-indigo-600 text-white"><Sparkles className="size-3.5" /></span>
            </Button>
            <motion.aside
                id={panelId}
                aria-label="创作 Agent 面板"
                aria-hidden={!panelOpen || panelClosing}
                inert={!panelOpen || panelClosing}
                className="absolute right-0 bottom-[64px] z-40 flex max-w-[calc(100dvw-40px)] origin-bottom-right flex-col rounded-[26px] border shadow-2xl"
                data-canvas-shortcuts-ignore
                initial={false}
                animate={panelOpen ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: resizing ? 0 : PANEL_MOTION_SECONDS * 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ width, height: "min(640px, calc(100dvh - 154px))", pointerEvents: panelOpen ? "auto" : "none", background: theme.node.panel, borderColor: theme.node.stroke, color: theme.node.text }}
            >
                <button type="button" className="absolute inset-y-5 left-0 z-40 hidden w-3 -translate-x-1/2 cursor-col-resize sm:block" onPointerDown={startResize} aria-label="调整面板宽度" />
                <AgentPanelTabs value={activeTab} theme={theme} items={[{ value: "chat", label: "聊天", icon: <MessageSquare className="size-4" /> }, { value: "history", label: "历史", icon: <History className="size-4" /> }]} onChange={(activeTab) => setAgentState({ activeTab })}
                    right={<>
                        <PanelHeaderAction label="新对话" disabled={busy || !historyReady} onClick={() => { useAgentChatStore.getState().createThread(projectId); setAgentState({ activeTab: "chat" }); }}><Plus className="size-4" /></PanelHeaderAction>
                        <PanelHeaderAction label="收起面板" onClick={(event) => { useAgentStore.getState().closePanel(); if (event.detail === 0) requestAnimationFrame(() => launcherRef.current?.focus()); }}><Minus className="size-4" /></PanelHeaderAction>
                    </>}
                />
                {activeTab === "chat" ? <AgentChat key={projectId} /> : <AgentHistoryView />}
            </motion.aside>
        </div>
    );
}

function PanelHeaderAction({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: MouseEventHandler<HTMLButtonElement>; children: ReactNode }) {
    const open = useAgentStore((state) => state.panelOpen);
    return <TooltipProvider delayDuration={100}>
        <Tooltip>
            <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" className="agent-panel-action" disabled={disabled} aria-label={label} onClick={onClick}>{children}</Button>
            </TooltipTrigger>
            {open && <TooltipContent className="agent-panel-tip" sideOffset={2}>{label}</TooltipContent>}
        </Tooltip>
    </TooltipProvider>;
}
