import { SlidersHorizontal } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infinite-canvas/plugin-sdk/ui/tabs";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { AudioSettingsPanel } from "@workbench/components/audio-settings-panel";
import { ImageSettingsPanel, imageSizeLabel } from "@workbench/components/image-settings-panel";
import { VideoSettingsPanel, videoResolutionLabel, videoSecondsLabel, videoSizeLabel } from "@workbench/components/video-settings-panel";
import { agentOptionKeys, pickAgentGenerationOptions, type AgentGenerationOptions } from "@workbench/lib/agent/create-generation-options";
import { audioFormatLabel, audioSpeedLabel, audioVoiceLabel } from "@workbench/lib/audio-generation";
import type { CanvasTheme } from "@workbench/lib/canvas-theme";
import type { CreateKind, CreateMode } from "@workbench/services/create/logs";
import type { AiConfig } from "@workbench/stores/use-config-store";

const modes = [["image", "图片"], ["video", "视频"], ["audio", "音频"]] as const;

function parameterSummary(kind: CreateKind, config: AiConfig) {
    if (kind === "image") return `${imageSizeLabel(config.size).replace(/^(\d+)k/i, "$1K")} · ${Math.max(1, Math.min(10, Number(config.count) || 1))} 张`;
    if (kind === "video") return `${videoResolutionLabel(config.vquality, config.model || config.videoModel)} · ${videoSizeLabel(config.videoSize)} · ${videoSecondsLabel(config.videoSeconds)}`;
    return `${audioVoiceLabel(config.audioVoice)} · ${audioFormatLabel(config.audioFormat)} · ${audioSpeedLabel(config.audioSpeed)}`;
}

export function CreateGenerationSettings({ type, config, updateConfig, agentOptions, onAgentOptionsChange, theme }: {
    type: CreateMode;
    config: AiConfig;
    updateConfig: (key: keyof AgentGenerationOptions, value: string) => unknown;
    agentOptions: AgentGenerationOptions;
    onAgentOptionsChange: Dispatch<SetStateAction<AgentGenerationOptions>>;
    theme: CanvasTheme;
}) {
    const [presetKind, setPresetKind] = useState<CreateKind>("image");
    const isAgent = type === "agent";
    const kind = isAgent ? presetKind : type;
    const activePreset = isAgent ? pickAgentGenerationOptions(agentOptions, kind) : {};
    const panelConfig = isAgent
        ? { ...config, ...activePreset, model: kind === "video" ? config.videoModel : config.model }
        : config;
    const hasPreset = Object.keys(activePreset).length > 0;
    const summary = parameterSummary(kind, panelConfig);
    const update = (key: keyof AgentGenerationOptions, value: string) => {
        if (isAgent) onAgentOptionsChange((current) => ({ ...current, [key]: value }));
        else updateConfig(key, value);
    };
    const reset = () => onAgentOptionsChange((current) => {
        const next = { ...current };
        for (const key of agentOptionKeys[kind]) delete next[key];
        return next;
    });
    const panelProps = { config: panelConfig, onConfigChange: update, theme, showTitle: false, className: "w-full space-y-4" };
    const panel = kind === "image" ? <ImageSettingsPanel {...panelProps} />
        : kind === "video" ? <VideoSettingsPanel {...panelProps} />
            : <AudioSettingsPanel {...panelProps} />;

    return <Popover key={type}>
        <PopoverTrigger asChild>
            <Button type="button" variant="outline" aria-label={isAgent ? "Agent 生成参数" : "生成参数"} title={isAgent && !hasPreset ? "当前显示默认参数，点击可为 Agent 设置预设" : undefined}
                className="h-8 shrink-0 rounded-full px-2.5 font-normal sm:px-3">
                <SlidersHorizontal data-icon="inline-start" />
                <span className="hidden truncate sm:inline">{summary}</span>
            </Button>
        </PopoverTrigger>
        <PopoverContent align="start" side="top" collisionPadding={12} onOpenAutoFocus={(event) => event.preventDefault()}
            className={cn("thin-scrollbar overflow-y-auto overscroll-contain p-4", kind === "image" ? "max-h-[min(680px,var(--radix-popover-content-available-height,70dvh))] w-[min(520px,calc(100vw-24px))]" : "max-h-[min(560px,var(--radix-popover-content-available-height,70dvh))] w-[min(340px,calc(100vw-24px))]")}>
            {isAgent ? <Tabs value={kind} onValueChange={(value) => setPresetKind(value as CreateKind)} className="gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <TabsList aria-label="生成参数类型" className="h-8 rounded-full border bg-muted/60 p-0.5">
                        {modes.map(([value, label]) => <TabsTrigger key={value} value={value}
                            className="h-7 rounded-full border-0 px-3 font-normal dark:data-[state=active]:bg-input/80">{label}</TabsTrigger>)}
                    </TabsList>
                    {hasPreset ? <Button type="button" variant="ghost" size="xs" onClick={reset}>清除本类预设</Button> : null}
                </div>
                <p className="text-xs text-muted-foreground">已选参数会带入生成卡片，确认前仍可修改。</p>
                {modes.map(([value]) => <TabsContent key={value} value={value}>{value === kind ? panel : null}</TabsContent>)}
            </Tabs> : panel}
        </PopoverContent>
    </Popover>;
}
