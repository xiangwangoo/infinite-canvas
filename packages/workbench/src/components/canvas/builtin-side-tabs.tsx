import { BookOpen, Folder, Layers3 } from "lucide-react";
import { canvasSideTabs } from "@infinite-canvas/plugin-sdk/builtin";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { CanvasNodesTab } from "./side-panel/nodes";
import { CanvasAssetsTab } from "./side-panel/assets";
import { CanvasPromptsTab } from "./side-panel/prompts";

let registered = false;

export function registerBuiltinSideTabs() {
    if (registered) return;
    registered = true;
    builtinPlugin.extensions.contribute(canvasSideTabs, { id: "builtin:canvas", value: { title: "节点", icon: <Layers3 aria-hidden="true" className="size-[18px]" />, Content: CanvasNodesTab } });
    builtinPlugin.extensions.contribute(canvasSideTabs, { id: "builtin:assets", value: { title: "资产", icon: <Folder aria-hidden="true" className="size-[18px]" />, Content: CanvasAssetsTab } });
    builtinPlugin.extensions.contribute(canvasSideTabs, { id: "builtin:prompts", value: { title: "提示词", icon: <BookOpen aria-hidden="true" className="size-[18px]" />, Content: CanvasPromptsTab } });
}
