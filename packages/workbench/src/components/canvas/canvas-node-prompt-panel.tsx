import { useEffect, useState } from "react";
import { ArrowUp, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@infinite-canvas/plugin-sdk/ui/tooltip";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { toast } from "sonner";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";

import { ModelPicker, pickerTriggerClassName } from "@workbench/components/model-picker";
import { defaultConfig, resolveModelForCapability, useConfigStore, useEffectiveConfig, type AiConfig } from "@workbench/stores/use-config-store";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { computeMediaSize, inferMediaScale } from "@workbench/lib/media-size";
import { getNodeDefinition } from "@workbench/lib/canvas/node-registry";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { CanvasImageSettingsPopover } from "./canvas-image-settings-popover";
import { CanvasPromptLibrary } from "./canvas-prompt-library";
import { CanvasAudioSettingsPopover, type CanvasAudioSettingKey } from "./canvas-audio-settings-popover";
import { CanvasPromptChipInput } from "./canvas-prompt-chip-input";
import { CanvasVideoSettingsPopover } from "./canvas-video-settings-popover";
import { CanvasTextSettingsPopover } from "./canvas-text-settings-popover";
import { type CanvasGenerationMode, type CanvasNodeData } from "@infinite-canvas/shared/canvas/schema/canvas";
import type { CanvasNodeContext, CanvasSession, ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { canvasApply, canvasFocusNode, nodeGenerate, nodeStop } from "@infinite-canvas/plugin-sdk/builtin";
import { hostActions } from "@workbench/lib/canvas/host-actions";
import { canvasBinding } from "@workbench/lib/plugins/runtime";
import { executeCommand } from "@workbench/lib/plugins/commands";
import { getPluginErrorMessage, PluginError } from "@infinite-canvas/shared/plugins";
import { ModelExecutionError } from "@infinite-canvas/shared/model-http";
import { buildNodeMentionReferences } from "@workbench/lib/canvas/canvas-resource-references";
import { applyNodeConfigPatch } from "@workbench/lib/canvas/canvas-node-factory";
import { isNodeGenerationStopped } from "@workbench/lib/canvas/confirm-node-stop";
import { CanvasNodeReferenceBar } from "./canvas-node-reference-bar";

export type CanvasNodeGenerationMode = CanvasGenerationMode;

type CanvasNodePromptPanelProps = {
    ctx: CanvasNodeContext;
    session: CanvasSession;
    mode: CanvasNodeGenerationMode;
    onImageSettingsOpenChange?: (open: boolean) => void;
};

export function CanvasNodePromptPanel({ ctx, session, mode, onImageSettingsOpenChange }: CanvasNodePromptPanelProps) {
    const { node, isGenerating: isRunning } = ctx;
    const nodes = ctx.getNodes();
    const connectedNodes = ctx.getUpstream();
    const mentionReferences = buildNodeMentionReferences(node, nodes, ctx.getConnections(), ctx.scope);
    const globalConfig = useEffectiveConfig();
    const openConfigDialog = useConfigStore((state) => state.openConfigDialog);
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const fixedRatio = mode === "image" ? getNodeDefinition(node.type)?.useBuiltinPanel?.imageAspectRatio : undefined;
    const nodeConfig = buildNodeConfig(globalConfig, node, mode);
    // 固定宽高比的节点只保留分辨率选择，尺寸统一按该比例换算，一次生成一张。
    const config = fixedRatio ? { ...nodeConfig, size: computeMediaSize(inferMediaScale(nodeConfig.size) === "auto" ? "2k" : inferMediaScale(nodeConfig.size), fixedRatio), count: "1" } : nodeConfig;
    const hasTextContent = mode === "text" && Boolean(node.metadata?.content);
    const hasImageContent = mode === "image" && Boolean(node.metadata?.storageKey || node.metadata?.content);
    const canUseReferences = mentionReferences.some((reference) => reference.nodeId !== node.id && (mode === "audio" ? reference.kind === "text" : mode !== "text" || reference.kind === "text" || reference.kind === "image"));
    const [prompt, setPrompt] = useState(node.metadata?.composerContent ?? node.metadata?.prompt ?? "");
    const [expanded, setExpanded] = useState(false);
    const [stoppingNodeId, setStoppingNodeId] = useState<string>();
    const isStopping = stoppingNodeId === node.id;
    const [suggestedReferenceId, setSuggestedReferenceId] = useState<string>();
    const report = (error: unknown) => {
        if (ctx.scope.signal.aborted) return;
        const cause = error instanceof PluginError && error.code === "PLUGIN_OPERATION_FAILED" ? error.cause : error;
        const message = cause instanceof ModelExecutionError ? cause.message : getPluginErrorMessage(error);
        void toast.error(message, workbenchMessageOptions.error);
    };
    const onConfigChange = (nodeId: string, patch: Partial<CanvasNodeData["metadata"]>) => {
        const current = ctx.getNode(nodeId);
        if (!current) return;
        const next = applyNodeConfigPatch(structuredClone(current) as CanvasNodeData, patch);
        const size = next.width !== current.width || next.height !== current.height ? { width: next.width, height: next.height, position: next.position } : undefined;
        void ctx.commands.execute(canvasApply, { ops: [{ type: "update_node", id: nodeId, metadata: patch, patch: size }] }, { scope: ctx.scope }).catch(report);
    };
    const onStartReferenceSelection = (nodeId: string) => { void hostActions.nodeSelectReferences({ nodeId }, ctx.scope.signal).catch(report); };
    const onDisconnectReference = async (fromNodeId: string, toNodeId: string) => {
        const ids = ctx.getConnections().filter((edge) => edge.fromNodeId === fromNodeId && edge.toNodeId === toNodeId).map((edge) => edge.id);
        try {
            await ctx.commands.execute(canvasApply, { ops: [{ type: "delete_connections", ids }] }, { scope: ctx.scope });
        } catch (error) {
            report(error);
            throw error;
        }
    };

    // Restore prompts only when switching nodes; preserve the current input after generation on the same node.
    useEffect(() => {
        setPrompt(node.metadata?.composerContent ?? node.metadata?.prompt ?? "");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [node.id]);

    const updatePrompt = (value: string) => {
        setPrompt(value);
        onConfigChange(node.id, { composerContent: value });
    };

    // The task belongs to the canvas, not to the open lifetime of this composer.
    const taskOptions = { scope: canvasBinding(session), session };
    const submit = () => {
        const text = prompt;
        if (ctx.scope.signal.aborted || (!text && !canUseReferences) || isRunning || isStopping) return;
        void executeCommand(nodeGenerate, { nodeId: node.id, mode, prompt: text }, taskOptions).catch((error) => {
            if (!isNodeGenerationStopped(error)) report(error);
        });
    };

    const promptPlaceholder = ({ "image": "描述要生成的图片内容", "video": "描述要生成的视频内容", "audio": "描述要生成的音频内容", "text": "请输入你想要生成的文本内容", "editImage": "请输入你想要把这张图修改成什么", "editText": "请输入你想要将本段文本修改成什么" } as Record<string, string>)[mode === "image" && hasImageContent ? "editImage" : mode === "text" && hasTextContent ? "editText" : mode];

    return (
        <div
            data-canvas-no-zoom
            className="relative left-1/2 rounded-2xl border p-3 shadow-2xl"
            style={{ width: expanded ? "min(760px, calc(100vw - 32px))" : "100%", transform: expanded ? "translate(-50%, calc(-100% + 320px))" : "translateX(-50%)", background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
        >
            <CanvasNodeReferenceBar nodeId={node.id} scope={ctx.scope} nodes={nodes} connectedNodes={connectedNodes} orderedReferences={mentionReferences} suggestedReferenceId={suggestedReferenceId} onDisconnect={onDisconnectReference} onStartSelection={(id) => { if (expanded) setExpanded(false); onStartReferenceSelection(id); }}
                headerAction={<Tooltip><TooltipTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 rounded-lg" style={{ color: theme.node.muted }} onClick={() => setExpanded((value) => !value)} aria-label={expanded ? "收起编辑" : "放大编辑"}>
                        {expanded ? <Minimize2 className="size-3.5" aria-hidden="true" /> : <Maximize2 className="size-3.5" aria-hidden="true" />}
                    </Button>
                </TooltipTrigger><TooltipContent>{expanded ? "收起编辑" : "放大编辑"}</TooltipContent></Tooltip>}
            />
            <CanvasPromptChipInput
                value={prompt}
                references={mentionReferences}
                onSuggestionChange={setSuggestedReferenceId}
                onFocusReference={(id) => { void ctx.commands.execute(canvasFocusNode, { nodeId: id }, { scope: ctx.scope }).catch(report); }}
                onChange={updatePrompt}
                onSubmit={submit}
                className={`thin-scrollbar ${expanded ? "h-[min(42vh,360px)] min-h-56" : "h-28"} w-full cursor-text resize-none rounded-lg py-2 pr-3 text-left text-[15px] leading-6 outline-none`}
                style={{ color: theme.node.text }}
                placeholder={promptPlaceholder}
            />

            <div className="mt-2 flex min-w-0 items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
                    {mode === "image" ? (
                        <>
                            <ModelPicker config={config} value={config.model} onChange={(model) => onConfigChange(node.id, { model })} capability="image" onMissingConfig={() => openConfigDialog(true)} className="max-w-[190px]" />
                            <CanvasImageSettingsPopover
                                config={config}
                                fixedRatio={fixedRatio}
                                placement="topLeft"
                                onConfigChange={(key, value) => onConfigChange(node.id, key === "count" ? { count: Number(value) || 1 } : { [key]: value })}
                                onMissingConfig={() => openConfigDialog(true)}
                                onOpenChange={onImageSettingsOpenChange}
                            />
                        </>
                    ) : mode === "video" ? (
                        <>
                            <ModelPicker config={config} value={config.model} onChange={(model) => onConfigChange(node.id, { model })} capability="video" onMissingConfig={() => openConfigDialog(true)} className="max-w-[160px]" />
                            <Select value={config.videoMode === "reference" ? "reference" : "frames"} onValueChange={(videoMode) => onConfigChange(node.id, { videoMode })}>
                                <SelectTrigger aria-label="视频模式" className={cn(pickerTriggerClassName, "shrink-0")}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent side="top" sideOffset={6} align="start" data-canvas-no-zoom data-canvas-shortcuts-ignore className="min-w-[132px] rounded-lg border p-1 shadow-lg" style={{ background: theme.toolbar.panel, color: theme.node.text, borderColor: theme.toolbar.border }}>
                                    <SelectItem value="frames" className="rounded-md">首尾帧模式</SelectItem>
                                    <SelectItem value="reference" className="rounded-md">全能参考模式</SelectItem>
                                </SelectContent>
                            </Select>
                            <CanvasVideoSettingsPopover config={config} onConfigChange={(key, value) => onConfigChange(node.id, videoConfigPatch(key, value))} />
                        </>
                    ) : mode === "audio" ? (
                        <>
                            <ModelPicker config={config} value={config.model} onChange={(model) => onConfigChange(node.id, { model })} capability="audio" onMissingConfig={() => openConfigDialog(true)} className="max-w-[190px]" />
                            <CanvasAudioSettingsPopover config={config} buttonClassName="!h-10 !max-w-[170px] !justify-start !rounded-full !px-3" onConfigChange={(key, value) => onConfigChange(node.id, audioConfigPatch(key, value))} />
                        </>
                    ) : (
                        <>
                            <ModelPicker config={config} value={config.model} onChange={(model) => onConfigChange(node.id, { model })} capability="text" onMissingConfig={() => openConfigDialog(true)} className="max-w-[190px]" />
                            <CanvasTextSettingsPopover config={config} count={node.metadata?.textCount || 1} onConfigChange={(_, value) => onConfigChange(node.id, { reasoningEffort: value })} onCountChange={(textCount) => onConfigChange(node.id, { textCount })} />
                        </>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <CanvasPromptLibrary onSelect={updatePrompt} />
                    <Button
                        type="button"
                        className="size-9 shrink-0 rounded-full p-0 shadow-sm"
                        disabled={isStopping || (!isRunning && !prompt && !canUseReferences)}
                        onClick={(event) => {
                            if (ctx.scope.signal.aborted || event.detail > 1 || isStopping) return;
                            if (!isRunning) {
                                submit();
                                return;
                            }
                            setStoppingNodeId(node.id);
                            void executeCommand(nodeStop, { nodeId: node.id }, taskOptions)
                                .catch(report)
                                .finally(() => setStoppingNodeId((current) => current === node.id ? undefined : current));
                        }}
                        aria-label={isStopping ? "正在停止生成" : isRunning ? "停止生成" : "生成"}
                        title={isStopping ? "正在停止生成" : isRunning ? "停止生成" : "生成"}
                        aria-busy={isStopping}
                    >
                        {isRunning || isStopping
                            ? <span className="size-3 rounded-[3px] bg-current" aria-hidden="true" />
                            : <ArrowUp className="size-4" aria-hidden="true" />}
                    </Button>
                </div>
            </div>
        </div>
    );
}

function buildNodeConfig(globalConfig: AiConfig, node: ReadonlyCanvasNode, mode: CanvasNodeGenerationMode): AiConfig {
    return {
        ...globalConfig,
        model: resolveModelForCapability(globalConfig, node.metadata?.model, mode),
        reasoningEffort: node.metadata?.reasoningEffort || globalConfig.reasoningEffort || defaultConfig.reasoningEffort,
        quality: node.metadata?.quality || globalConfig.quality || defaultConfig.quality,
        size: node.metadata?.size || (mode === "video" ? globalConfig.videoSize : globalConfig.size) || defaultConfig.size,
        videoSize: node.metadata?.size || globalConfig.videoSize || defaultConfig.videoSize,
        background: node.metadata?.background ?? globalConfig.background ?? defaultConfig.background,
        videoSeconds: node.metadata?.seconds || globalConfig.videoSeconds || defaultConfig.videoSeconds,
        vquality: node.metadata?.vquality || globalConfig.vquality || defaultConfig.vquality,
        videoGenerateAudio: node.metadata?.generateAudio || globalConfig.videoGenerateAudio || defaultConfig.videoGenerateAudio,
        videoWatermark: node.metadata?.watermark || globalConfig.videoWatermark || defaultConfig.videoWatermark,
        videoMode: node.metadata?.videoMode || globalConfig.videoMode || defaultConfig.videoMode,
        audioVoice: node.metadata?.audioVoice || globalConfig.audioVoice || defaultConfig.audioVoice,
        audioFormat: node.metadata?.audioFormat || globalConfig.audioFormat || defaultConfig.audioFormat,
        audioSpeed: node.metadata?.audioSpeed || globalConfig.audioSpeed || defaultConfig.audioSpeed,
        audioInstructions: node.metadata?.audioInstructions || globalConfig.audioInstructions || defaultConfig.audioInstructions,
        count: String(node.metadata?.count || (mode === "image" ? globalConfig.canvasImageCount || globalConfig.count : globalConfig.count) || defaultConfig.count),
    };
}

function videoConfigPatch(key: keyof AiConfig, value: string) {
    if (key === "videoSize") return { size: value };
    if (key === "videoSeconds") return { seconds: value };
    if (key === "videoGenerateAudio") return { generateAudio: value };
    if (key === "videoWatermark") return { watermark: value };
    if (key === "videoMode") return { videoMode: value };
    return { [key]: value };
}

function audioConfigPatch(key: CanvasAudioSettingKey, value: string) {
    if (key === "audioVoice") return { audioVoice: value };
    if (key === "audioFormat") return { audioFormat: value };
    if (key === "audioSpeed") return { audioSpeed: value };
    return { audioInstructions: value };
}
