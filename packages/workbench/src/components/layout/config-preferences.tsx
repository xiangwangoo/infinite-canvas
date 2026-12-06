import { Check } from "lucide-react";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infinite-canvas/plugin-sdk/ui/tabs";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { useId, useState } from "react";
import type { ModelCapability } from "@infinite-canvas/shared/models";
import { ModelPicker } from "@workbench/components/model-picker";
import { generationOptionCatalog, normalizeGenerationOptions, type GenerationOptionCategory } from "@workbench/lib/generation-options";
import { useConfigStore } from "@workbench/stores/use-config-store";
import styles from "./app-config-modal.module.css";
import { SettingsNetworkSwitch } from "./settings-network-controls";

const modelGroups: { capability: ModelCapability; modelKey: "imageModel" | "videoModel" | "textModel" | "audioModel"; label: string }[] = [
    { capability: "image", modelKey: "imageModel", label: "默认生图模型" },
    { capability: "video", modelKey: "videoModel", label: "默认视频模型" },
    { capability: "text", modelKey: "textModel", label: "默认文本模型" },
    { capability: "audio", modelKey: "audioModel", label: "默认音频模型" },
];

const optionGroups: { id: string; label: string; categories: GenerationOptionCategory[] }[] = [
    { id: "image", label: "图片", categories: ["quality", "imageScale", "imageRatio", "imageCount"] },
    { id: "video", label: "视频", categories: ["videoResolution", "videoRatio"] },
    { id: "audio", label: "音频", categories: ["audioVoice", "audioFormat", "audioSpeed"] },
];

export function ConfigPreferences() {
    const sectionId = useId();
    const config = useConfigStore((state) => state.config);
    const updateConfig = useConfigStore((state) => state.updateConfig);
    const options = normalizeGenerationOptions(config.generationOptions);
    const updateOptions = (category: GenerationOptionCategory, next: (typeof options)[GenerationOptionCategory]) => updateConfig("generationOptions", { ...options, [category]: next });
    const toggleOption = (category: GenerationOptionCategory, value: string) => {
        const current = options[category];
        const target = current.find((option) => option.value === value);
        if (!target) return;
        if (target.enabled && current.filter((option) => option.enabled).length <= 1) return;
        updateOptions(category, current.map((option) => option.value === value ? { ...option, enabled: !option.enabled } : option));
    };
    const addOption = (category: GenerationOptionCategory, value: string, label: string) => {
        const raw = value.trim();
        if (!raw) return;
        const numeric = category === "imageCount" ? Number(raw) : null;
        if (numeric !== null && (!/^\d+$/.test(raw) || numeric < 1)) return;
        const text = numeric === null ? raw : String(numeric);
        const current = options[category];
        const existing = current.find((option) => option.value === text);
        if (existing) {
            // 同名值再次新增时允许更新中文名称，便于把英文值映射成中文显示。
            const nextLabel = label.trim() || existing.label;
            if (!existing.enabled || nextLabel !== existing.label) updateOptions(category, current.map((option) => option.value === text ? { ...option, enabled: true, label: nextLabel } : option));
        } else updateOptions(category, [...current, { value: text, label: label.trim() || (category === "imageCount" ? `${text} 张` : text), enabled: true }]);
    };
    return <div className="space-y-6">
        <section aria-labelledby={sectionId}>
            <h3 id={sectionId} className="mb-3 text-sm font-semibold">默认模型</h3>
            <div className="grid gap-x-5 gap-y-3 md:grid-cols-2">
                {modelGroups.map(({ capability, modelKey, label }) => <div key={modelKey} className="min-w-0">
                    <label htmlFor={`${sectionId}-${modelKey}`} className="mb-1.5 block w-fit text-sm">{label}</label>
                    <ModelPicker id={`${sectionId}-${modelKey}`} config={config} value={config[modelKey]} onChange={(model) => updateConfig(modelKey, model)} capability={capability} fullWidth />
                </div>)}
            </div>
        </section>
        <section aria-labelledby={`${sectionId}-options`} className={`${styles.channels} border-t border-border/70 pt-5`}>
            <h3 id={`${sectionId}-options`} className="mb-1 text-sm font-semibold">生成参数选项</h3>
            <p className="mb-3 text-xs leading-5 text-muted-foreground">点击标签可在创作和画布的参数菜单中显示或隐藏该选项；每项至少保留一个。</p>
            <Tabs defaultValue="image" className="gap-3">
                <TabsList aria-label="生成参数类型">
                    {optionGroups.map(({ id, label }) => <TabsTrigger key={id} value={id} className="px-4">{label}</TabsTrigger>)}
                </TabsList>
                {optionGroups.map(({ id, categories }) => <TabsContent key={id} value={id}>
                    <div className="divide-y divide-border/70 rounded-lg border border-border/70 px-3 sm:px-4">
                        {categories.map((category) => <OptionCategoryEditor
                            key={category}
                            label={generationOptionCatalog[category].label}
                            options={options[category]}
                            namePlaceholder={category === "quality" ? "中文名（如 超高）" : "名称（可选）"}
                            valuePlaceholder={optionValuePlaceholder(category)}
                            onToggle={(value) => toggleOption(category, value)}
                            onAdd={(value, label) => addOption(category, value, label)}
                            onRestore={() => updateOptions(category, options[category].map((option) => ({ ...option, enabled: true })))}
                        />)}
                    </div>
                </TabsContent>)}
            </Tabs>
        </section>
        <section aria-labelledby={`${sectionId}-generation`} className={`${styles.channels} generation-preferences settings-network generation-workspace-controls space-y-4 border-t border-border/70 pt-5`}>
            <h3 id={`${sectionId}-generation`} className="text-sm font-semibold">画布与交互</h3>
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <label htmlFor={`${sectionId}-count`} className="block w-fit text-sm">画布默认生图张数</label>
                    <p id={`${sectionId}-count-help`} className="mt-1 text-xs leading-5 text-muted-foreground">只用于新建画布图片节点。创作页在输入框旁选择张数。</p>
                </div>
                <Input id={`${sectionId}-count`} className="settings-network-field w-20 shrink-0" type="number" min={1} max={15} aria-describedby={`${sectionId}-count-help`} value={config.canvasImageCount}
                    onChange={(event) => updateConfig("canvasImageCount", event.target.value)} onBlur={(event) => updateConfig("canvasImageCount", normalizeImageCount(event.target.value))} />
            </div>
            <div className="flex min-h-8 items-center justify-between gap-3">
                <label htmlFor={`${sectionId}-focus`} className="text-sm">选中自动居中</label>
                <SettingsNetworkSwitch id={`${sectionId}-focus`} checked={config.autoFocusOnSelect} onCheckedChange={(checked) => updateConfig("autoFocusOnSelect", checked)} />
            </div>
            <div>
                <label htmlFor={`${sectionId}-system-prompt`} className="mb-2 block w-fit text-sm">系统提示词</label>
                <Textarea id={`${sectionId}-system-prompt`} rows={4} className="min-h-0" value={config.systemPrompt} placeholder="例如：你是一位擅长电影感写实摄影的视觉导演。" onChange={(event) => updateConfig("systemPrompt", event.target.value)} />
            </div>
        </section>
    </div>;
}

function optionValuePlaceholder(category: GenerationOptionCategory) {
    return ({
        quality: "英文值（如 xhigh）",
        imageScale: "值（如 6k）",
        imageRatio: "值（如 5:4）",
        imageCount: "数字（如 8）",
        videoResolution: "值（如 1440）",
        videoRatio: "值（如 5:4）",
        audioVoice: "值（如 luna）",
        audioFormat: "值（如 m4a）",
        audioSpeed: "值（如 2）",
    } as Record<GenerationOptionCategory, string>)[category];
}

function OptionCategoryEditor({ label, options, namePlaceholder, valuePlaceholder, onToggle, onAdd, onRestore }: {
    label: string;
    options: { value: string; label: string; enabled: boolean }[];
    namePlaceholder: string;
    valuePlaceholder: string;
    onToggle: (value: string) => void;
    onAdd: (value: string, label: string) => void;
    onRestore: () => void;
}) {
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
    const [value, setValue] = useState("");
    const enabled = options.filter((option) => option.enabled).length;
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!value.trim()) return;
        onAdd(value, name);
        setAdding(false);
        setName("");
        setValue("");
    };
    return <div className="min-w-0 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="min-w-0 truncate text-sm font-medium">{label}<span className="ml-1.5 text-xs font-normal text-muted-foreground">{enabled}/{options.length}</span></span>
            <div className="flex shrink-0 items-center gap-1">
                <Button type="button" variant="ghost" size="xs" onClick={() => setAdding((current) => !current)}>{adding ? "取消" : "新增"}</Button>
                {enabled < options.length ? <Button type="button" variant="ghost" size="xs" onClick={onRestore}>恢复全部</Button> : null}
            </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
            {options.map((option) => <button
                key={option.value}
                type="button"
                aria-pressed={option.enabled}
                disabled={option.enabled && enabled <= 1}
                title={option.enabled ? enabled <= 1 ? "至少保留一个可选项" : "隐藏此选项" : "显示此选项"}
                className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-60",
                    option.enabled ? "border-foreground/25 bg-muted text-foreground" : "border-dashed text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
                onClick={() => onToggle(option.value)}
            >
                {option.enabled ? <Check className="size-3" aria-hidden="true" /> : null}
                {option.label}
            </button>)}
        </div>
        {adding ? <form className="mt-2 flex flex-wrap items-center gap-1.5" onSubmit={submit}>
            <Input className="h-8 w-32" aria-label={`${label}选项名称`} placeholder={namePlaceholder} value={name} onChange={(event) => setName(event.target.value)} />
            <Input className="h-8 w-32" aria-label={`${label}选项值`} placeholder={valuePlaceholder} value={value} onChange={(event) => setValue(event.target.value)} />
            <Button type="submit" size="xs" disabled={!value.trim()}>添加</Button>
        </form> : null}
    </div>;
}

function normalizeImageCount(value: string) {
    return String(Math.max(1, Math.min(15, Math.floor(Math.abs(Number(value)) || 3))));
}
