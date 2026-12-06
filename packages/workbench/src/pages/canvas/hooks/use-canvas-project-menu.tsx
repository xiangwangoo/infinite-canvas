import { useLayoutEffect } from "react";
import { useNavigate, type NavigateFunction } from "react-router-dom";
import { Home, Images } from "lucide-react";
import type { PluginMenuItem } from "@infinite-canvas/plugin-sdk";
import { menus } from "@infinite-canvas/plugin-sdk/builtin";
import type { CanvasSession } from "@workbench/lib/canvas/canvas-session";
import { builtinPlugin } from "@workbench/lib/plugins/registry";

export function registerCanvasProjectMenu(session: CanvasSession, navigate: NavigateFunction) {
    const release = builtinPlugin.extensions.contribute(menus, {
        id: "builtin:canvas-project-menu",
        value: {
            id: "builtin:canvas-project-menu",
            locations: ["canvas.projectMenu"],
            transform: ({ canvas, target, items }) => {
                if (target.location !== "canvas.projectMenu" || session.signal.aborted || canvas.projectId !== session.projectId) return items;
                const defaults: PluginMenuItem[] = [
                    { id: "builtin:home", type: "action", icon: <Home />, title: "主页", run: () => navigate("/") },
                    { id: "builtin:projects", type: "action", icon: <Images />, title: "我的画布", run: () => navigate("/canvas") },
                    { id: "builtin:project:separator", type: "separator" },
                ];
                return [...defaults, ...items];
            },
        },
    });
    return release;
}

export function useCanvasProjectMenu(session: CanvasSession) {
    const navigate = useNavigate();
    useLayoutEffect(() => registerCanvasProjectMenu(session, navigate), [session, navigate]);
}
