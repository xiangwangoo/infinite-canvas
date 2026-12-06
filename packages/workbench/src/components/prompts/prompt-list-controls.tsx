import { Search } from "lucide-react";
import { Toggle } from "radix-ui";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { cn } from "@infinite-canvas/plugin-sdk/ui/utils";
import { ALL_PROMPTS_OPTION } from "@workbench/services/api/prompts";
import { promptPeopleTags } from "@workbench/services/api/prompt-taxonomy";

type PromptFiltersProps = {
    categories: string[];
    tags: string[];
    selectedCategory: string;
    selectedTags: string[];
    onCategoryChange: (category: string) => void;
    onTagChange: (tag: string) => void;
    showStyles?: boolean;
    hidePeopleTags?: boolean;
    hideGroupLabels?: boolean;
    className?: string;
};

function FilterGroup({ label, options, selected, onChange, hideLabel = false }: { label: string; options: string[]; selected: string[]; onChange: (value: string) => void; hideLabel?: boolean }) {
    if (!options.length) return null;
    return <div role="group" aria-label={label}>
        {!hideLabel && <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-stone-400 dark:text-stone-500">{label}</div>}
        <div className="flex flex-wrap gap-1">
            {options.map((option) => {
                const pressed = selected.includes(option);
                return <Toggle.Root key={option} pressed={pressed} onPressedChange={() => onChange(option)} className={cn(
                    "cursor-pointer whitespace-nowrap text-muted-foreground transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:text-foreground",
                    "rounded-full px-3 py-1.5 text-xs aria-pressed:bg-foreground/[0.08]",
                )}>
                    {option === ALL_PROMPTS_OPTION ? "全部" : option}
                </Toggle.Root>;
            })}
        </div>
    </div>;
}

export function PromptFilters({ categories, tags, selectedCategory, selectedTags, onCategoryChange, onTagChange, showStyles = false, hidePeopleTags = false, hideGroupLabels = false, className }: PromptFiltersProps) {
    const people = tags.filter((tag) => promptPeopleTags.includes(tag));
    const styles = tags.filter((tag) => tag !== ALL_PROMPTS_OPTION && !promptPeopleTags.includes(tag));
    const selectedPersonTag = selectedTags.find((tag) => promptPeopleTags.includes(tag)) ?? ALL_PROMPTS_OPTION;
    return <div className={className}>
        <FilterGroup label="分类" hideLabel={hideGroupLabels} options={categories} selected={[selectedCategory]}
            onChange={(category) => onCategoryChange(category === selectedCategory ? ALL_PROMPTS_OPTION : category)} />
        {!hidePeopleTags && people.length > 0 && <FilterGroup label="人物细分" hideLabel={hideGroupLabels} options={[ALL_PROMPTS_OPTION, ...people]} selected={[selectedPersonTag]} onChange={onTagChange} />}
        {showStyles && styles.length > 0 && <FilterGroup label="风格与用法" options={styles} selected={selectedTags} onChange={onTagChange} />}
    </div>;
}

export function PromptSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
    return <label className="prompt-search flex h-10 shrink-0 items-center gap-1 rounded-[8px] border px-[11px]">
        <Search aria-hidden className="size-4 shrink-0 text-stone-400" />
        <Input value={value} aria-label={placeholder} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>;
}

export function PromptLoading({ className, small = false }: { className: string; small?: boolean }) {
    return <div role="status" aria-label="加载中" className={cn("flex items-center justify-center", className)}>
        <svg aria-hidden viewBox="0 0 20 20" className={cn("fill-current text-primary", small ? "size-3.5" : "size-5")}>
            <g className="origin-center animate-spin [animation-duration:1.2s] motion-reduce:animate-none">
                <circle cx="5" cy="5" r="4" opacity=".3" /><circle cx="15" cy="5" r="4" opacity=".5" />
                <circle cx="15" cy="15" r="4" opacity=".7" /><circle cx="5" cy="15" r="4" />
            </g>
        </svg>
    </div>;
}

