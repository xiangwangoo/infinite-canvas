import type { ReactNode } from "react";
import { CircleDot, Moon, Palette, Square, Sun } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import { AnimatedThemeToggler } from "@workbench/components/ui/animated-theme-toggler";
import { canvasThemes, type CanvasColorTheme } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";

export const applicationActionClassName = "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-black/5 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-40 dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-white [&_svg]:size-4";

const appearanceOptionClassName = "inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-current";
const backgroundOptions = [
    { value: "dots", label: "点", Icon: CircleDot },
    { value: "blank", label: "空白", Icon: Square },
] as const;

export function AppearanceMenu({ signal, canvas = false }: { signal: AbortSignal; canvas?: boolean }) {
    const colorTheme = useThemeStore((state) => state.theme);
    const backgroundMode = useThemeStore((state) => state.defaultCanvasBackground);
    const setBackground = useThemeStore((state) => state.setDefaultCanvasBackground);
    const theme = canvasThemes[colorTheme];
    const active = appearanceSelectionStyle(colorTheme);
    const label = canvas ? "画布外观" : "外观";
    const gridLabel = "网格样式";
    return <Popover>
        <PopoverTrigger className={`${applicationActionClassName} data-[state=open]:bg-black/5 dark:data-[state=open]:bg-white/10`}
            style={{ color: theme.node.text }} aria-label={label} title={label} data-canvas-action="builtin:appearance">
            <Palette className="size-4" />
        </PopoverTrigger>
        <PopoverContent side="bottom" align="end" sideOffset={8} aria-label={label} data-canvas-no-zoom data-canvas-shortcuts-ignore
            onOpenAutoFocus={(event) => event.preventDefault()}
            className="workbench-dialog z-[1000] w-[248px] max-w-[calc(100vw-32px)] rounded-xl p-2.5 shadow-xl"
            style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.toolbar.item }}>
            <div className="px-1 pb-2 text-sm font-medium opacity-65">{label}</div>
            <div className="px-1 pb-1.5 text-[11px] font-medium opacity-50">主题模式</div>
            <div className="grid grid-cols-2 gap-1 rounded-lg p-1" style={{ background: theme.toolbar.itemHover }}>
                <CanvasThemeButton targetTheme="light" signal={signal}><Sun className="size-4" />浅色</CanvasThemeButton>
                <CanvasThemeButton targetTheme="dark" signal={signal}><Moon className="size-4" />深色</CanvasThemeButton>
            </div>
            <div className="mt-3 px-1 pb-1.5 text-[11px] font-medium opacity-50">{gridLabel}</div>
            <RadioGroup.Root aria-label={gridLabel} orientation="horizontal" value={backgroundMode} onValueChange={(value) => { if (!signal.aborted) setBackground(value === "blank" ? "blank" : "dots"); }}
                className="grid grid-cols-2 gap-1 rounded-lg p-1" style={{ background: theme.toolbar.itemHover }}>
                {backgroundOptions.map(({ value, label, Icon }) => <RadioGroup.Item key={value} value={value} className={appearanceOptionClassName}
                    style={backgroundMode === value ? active : { color: theme.toolbar.item }}><Icon className="size-4" />{label}</RadioGroup.Item>)}
            </RadioGroup.Root>
        </PopoverContent>
    </Popover>;
}

function CanvasThemeButton({ targetTheme, signal, children }: { targetTheme: CanvasColorTheme; signal: AbortSignal; children: ReactNode }) {
    const colorTheme = useThemeStore((state) => state.theme);
    const setTheme = useThemeStore((state) => state.setTheme);
    const theme = canvasThemes[colorTheme];
    const active = colorTheme === targetTheme;
    const activeStyle = appearanceSelectionStyle(colorTheme);

    const label = targetTheme === "dark" ? "切换到深色主题" : "切换到浅色主题";

    return (
        <AnimatedThemeToggler
            theme={colorTheme}
            signal={signal}
            targetTheme={targetTheme}
            onThemeChange={(value) => { signal.throwIfAborted(); setTheme(value); }}
            className={appearanceOptionClassName}
            aria-pressed={active}
            style={active ? activeStyle : { color: theme.toolbar.item }}
            aria-label={label}
            title={label}
        >
            {children}
        </AnimatedThemeToggler>
    );
}

function appearanceSelectionStyle(colorTheme: CanvasColorTheme) {
    const { activeBg, activeText } = canvasThemes[colorTheme].toolbar;
    return colorTheme === "light" ? { background: "#111111", color: "#ffffff" } : { background: activeBg, color: activeText };
}
