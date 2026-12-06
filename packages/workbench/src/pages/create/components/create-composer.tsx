import { BookOpen, FolderPlus, LoaderCircle, Plus, Send, Square, X } from "lucide-react";
import { useId, useRef, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { motion } from "motion/react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@infinite-canvas/plugin-sdk/ui/tooltip";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import type { AgentGenerationOptions } from "@workbench/lib/agent/create-generation-options";
import { CreateGenerationSettings } from "./create-generation-settings";
import { CreateAgentSettings } from "./create-agent-settings";
import { ImageThumbnail } from "@workbench/components/image-thumbnail";
import { ModelPicker } from "@workbench/components/model-picker";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import type { AiConfig } from "@workbench/stores/use-config-store";
import type { ReferenceImage } from "@workbench/types/image";
import type { CreateMode } from "@workbench/services/create/logs";
import { CreationPromptEditor } from "./create-prompt-editor";

const createTypes = [["agent", "Agent 模式", "Agent"], ["image", "图片创作", "图片"], ["video", "视频创作", "视频"], ["audio", "音频创作", "音频"]] as const;

type UpdateAiConfig = <K extends Exclude<keyof AiConfig, "channels">>(key: K, value: AiConfig[K]) => unknown;

export function CreateComposer({ type, onTypeChange, prompt, onPromptChange, references, running, config, updateConfig, agentOptions, onAgentOptionsChange, onGenerate, onAddFiles, onRemoveReference, onPreviewReference, onOpenPrompts, onOpenAssets, openConfigDialog, onStop, inline = false, compactPrompt = false }: {
    type: CreateMode;
    onTypeChange: (type: CreateMode) => void;
    prompt: string;
    onPromptChange: (prompt: string) => void;
    references: ReferenceImage[];
    running: boolean;
    config: AiConfig;
    updateConfig: UpdateAiConfig;
    agentOptions: AgentGenerationOptions;
    onAgentOptionsChange: Dispatch<SetStateAction<AgentGenerationOptions>>;
    onGenerate: () => void;
    onAddFiles: (files: File[]) => void;
    onRemoveReference: (id: string) => void;
    onPreviewReference: (reference: ReferenceImage, references?: ReferenceImage[]) => void;
    onOpenPrompts?: () => void;
    onOpenAssets: () => void;
    openConfigDialog: (shouldPromptContinue?: boolean) => void;
    onStop?: () => void;
    inline?: boolean;
    compactPrompt?: boolean;
}) {
    const fileInput = useRef<HTMLInputElement>(null);
    // 输入框会在空白页和底部之间换位，按实例区分滑动指示条，避免跨位置飞入。
    const typeIndicatorId = useId();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const disabled = !prompt || running;
    const modelKey = type === "agent" ? "textModel" : type === "image" ? "imageModel" : type === "video" ? "videoModel" : "audioModel";
    return (
        <div className={inline ? "relative w-full" : "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background to-transparent px-3 pb-3 pt-12 sm:px-6 sm:pb-5"}>
            <div data-workbench-input-surface className={cn("pointer-events-auto mx-auto rounded-[24px] border bg-card px-3 pb-3 pt-3 sm:px-4 shadow-[0_16px_50px_rgba(0,0,0,0.09)]", !inline && "max-w-[1000px]")}>
                <div className="sm:flex sm:items-start sm:gap-3">
                    <div
                        className="flex min-h-[84px] items-center gap-3 overflow-x-auto px-1 py-2 sm:min-h-28 sm:max-w-[44%] sm:shrink-0"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                            event.preventDefault();
                            onAddFiles(Array.from(event.dataTransfer.files));
                        }}
                    >
                        <button
                            type="button"
                            className={cn(
                                "grid h-[72px] w-14 shrink-0 -rotate-6 place-items-center rounded-sm text-muted-foreground transition hover:rotate-0 hover:text-foreground",
                                compactPrompt ? "bg-foreground/[0.07] hover:bg-foreground/[0.12]" : "border border-dashed bg-muted/60 hover:bg-muted",
                            )}
                            onClick={() => fileInput.current?.click()}
                        >
                            <Plus className="size-5" />
                            <span className="sr-only">添加参考图</span>
                        </button>
                        <TooltipProvider delayDuration={120}>
                            {references.map((item, index) => (
                                <Tooltip key={item.id}>
                                    <TooltipTrigger asChild>
                                        <div className="group relative h-[72px] w-14 shrink-0 overflow-hidden rounded-sm border">
                                            <button type="button" className="block size-full cursor-zoom-in" aria-label={`查看${item.name}`} onClick={() => onPreviewReference(item, references)}>
                                                {item.storageKey
                                                    ? <ImageThumbnail storageKey={item.storageKey} alt={item.name} className="size-full" />
                                                    : item.url || item.dataUrl ? <img src={item.url || item.dataUrl} alt={item.name} className="size-full object-cover" /> : null}
                                            </button>
                                            <button type="button" className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-foreground opacity-0 shadow-sm transition group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => onRemoveReference(item.id)}>
                                                <X className="size-3" />
                                                <span className="sr-only">移除参考图</span>
                                            </button>
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" sideOffset={8} className="border-0 bg-transparent p-0 text-inherit shadow-none [&>svg]:hidden">
                                        <div className="overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
                                            {item.storageKey
                                                ? <ImageThumbnail storageKey={item.storageKey} alt={item.name} className="size-32" />
                                                : item.url || item.dataUrl ? <img src={item.url || item.dataUrl} alt={item.name} className="size-32 object-cover" /> : null}
                                            <div className="max-w-32 truncate border-t px-2 py-1 text-[11px]">图片{index + 1} · {item.name}</div>
                                        </div>
                                    </TooltipContent>
                                </Tooltip>
                            ))}
                        </TooltipProvider>
                    </div>
                    <div className="min-w-0 flex-1">
                        <CreationPromptEditor
                            hideExpand={compactPrompt}
                            value={prompt}
                            references={references}
                            placeholder={type === "agent" ? "描述你想完成的任务，Agent 会先给出生成卡片，确认后再生成…" : type === "image" ? "描述画面主体、风格、构图、光线和用途，输入 @ 引用参考图…" : type === "video" ? "描述镜头运动、主体动作、场景氛围和画面风格，输入 @ 引用参考图…" : "描述要生成的声音内容、语气和用途，例如温暖自然的中文旁白…"}
                            onChange={onPromptChange}
                            onSubmit={onGenerate}
                        />
                    </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 sm:flex-wrap sm:gap-2">
                    <Select value={type} onValueChange={(value) => onTypeChange(value as CreateMode)}>
                        <SelectTrigger size="sm" aria-label="创作类型" className="shrink-0 rounded-full sm:hidden"><SelectValue /></SelectTrigger>
                        <SelectContent>{createTypes.map(([value, , short]) => <SelectItem key={value} value={value}>{short}</SelectItem>)}</SelectContent>
                    </Select>
                    <div className="relative hidden shrink-0 sm:flex items-center rounded-full border bg-muted/60 p-0.5" role="tablist" aria-label="创作类型">
                        {createTypes.map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={type === value}
                                className={cn(
                                    "relative h-7 rounded-full px-3 text-sm transition-colors",
                                    type === value ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                                )}
                                onClick={() => onTypeChange(value)}
                            >
                                {type === value ? <motion.span layoutId={typeIndicatorId} className="absolute inset-0 rounded-full bg-background shadow-sm dark:bg-input/80" transition={{ type: "spring", stiffness: 500, damping: 34 }} /> : null}
                                <span className="relative">{label}</span>
                            </button>
                        ))}
                    </div>
                    <ModelPicker
                        config={config}
                        value={type === "agent" ? config.textModel : config[modelKey] || config.model}
                        capability={type === "agent" ? "text" : type}
                        onChange={(model) => updateConfig(modelKey, model)}
                        className="min-w-0 flex-1 sm:max-w-[220px] sm:min-w-[9rem] sm:flex-none"
                        onMissingConfig={() => openConfigDialog(false)}
                    />
                    <CreateGenerationSettings type={type} config={config} updateConfig={updateConfig} agentOptions={agentOptions} onAgentOptionsChange={onAgentOptionsChange} theme={theme} />
                    {type === "agent" ? <CreateAgentSettings /> : null}
                    <TooltipProvider>
                        {onOpenPrompts && <ComposerTool label="提示词" icon={<BookOpen className="size-4" />} onClick={onOpenPrompts} />}
                        <ComposerTool label="我的资产" icon={<FolderPlus className="size-4" />} onClick={onOpenAssets} />
                    </TooltipProvider>
                    <Button type="button" size="icon" className="ml-auto shrink-0 rounded-full" disabled={running ? !onStop : disabled} aria-busy={running} onClick={running && onStop ? onStop : onGenerate}>
                        {running && onStop ? <Square className="size-4 fill-current" /> : running ? <LoaderCircle className="animate-spin" /> : <Send />}
                        <span className="sr-only">{running && onStop ? "停止" : "生成"}</span>
                    </Button>
                </div>
            </div>
            <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => {
                    if (event.target.files) onAddFiles(Array.from(event.target.files));
                    event.target.value = "";
                }}
            />
        </div>
    );
}

function ComposerTool({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={onClick}>{icon}</Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
