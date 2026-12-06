import { Settings } from "lucide-react";
import { applicationActions } from "@infinite-canvas/plugin-sdk/builtin";
import { AppearanceMenu } from "./appearance-menu";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { useConfigStore } from "@workbench/stores/use-config-store";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { VersionReleaseModal } from "./version-release-modal";

let registered = false;
export function registerBuiltinApplicationActions() {
    if (registered) return;
    registered = true;
    builtinPlugin.extensions.contribute(applicationActions, {
        id: "builtin:application-actions",
        value: {
            transform: ({ ctx, target, items }) => {
                if (target.region !== "status") return [...items];
                const theme = useThemeStore.getState().theme;
                const style = target.variant === "canvas" ? { color: canvasThemes[theme].node.text } : undefined;
                const isCanvas = target.variant === "canvas";
                return [
                    { id: "builtin:config", type: "action", title: "配置", icon: <Settings className="size-4" />, hidden: !target.showConfig, run: () => {
                        ctx.scope.signal.throwIfAborted();
                        useConfigStore.getState().openConfigDialog(false);
                    } },
                    { id: "builtin:appearance", type: "content", title: "外观", content: <AppearanceMenu signal={ctx.scope.signal} canvas={isCanvas} /> },
                    { id: "builtin:version", type: "content", title: "Limitless 更新日志", hidden: isCanvas, content: <VersionReleaseModal style={style} /> },
                    ...items,
                ];
            },
        },
    });
}
