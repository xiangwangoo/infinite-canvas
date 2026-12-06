import { Group, ImageIcon, List, Music2, Sparkles, Type, Video } from "lucide-react";
import type { CanvasNodeDefinition, PluginMenuItem } from "@infinite-canvas/plugin-sdk";
import { menus, nodeCreate, nodeOpenPanel } from "@infinite-canvas/plugin-sdk/builtin";
import { CanvasNodeType, type Position } from "@infinite-canvas/shared/canvas/schema/canvas";
import { PluginError } from "@infinite-canvas/shared/plugins";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { getNodeDefinition, getNodePluginId, listNodeDefinitions } from "./node-registry";
import { encodeGroupModel, getModelConfigIssue, useConfigStore } from "@workbench/stores/use-config-store";
import { listCallScripts } from "@workbench/stores/use-call-script-store";
import { createCanvasNode } from "./canvas-node-factory";
import type { CanvasSession } from "./canvas-session";

export function registerCanvasCreationMenus(session: CanvasSession, getCanvasCenter: () => Position) {
    return builtinPlugin.extensions.contribute(menus, {
        id: "builtin:canvas-create",
        value: {
            id: "builtin:canvas-create",
            locations: ["canvas.create", "canvas.connectionCreate", "canvas.toolbar", "canvas.extensions"],
            transform: ({ ctx, canvas, target, items }) => {
                if (session.signal.aborted || canvas.projectId !== session.projectId) return items;
                let choices: Pick<CanvasNodeDefinition, "type" | "title" | "description" | "icon" | "showInCreateMenu">[];
                if (target.location === "canvas.connectionCreate") choices = [
                    { type: CanvasNodeType.Text, icon: <List />, title: "文本生成", description: "脚本、广告词、品牌文案" },
                    { type: CanvasNodeType.Image, icon: <ImageIcon />, title: "图片生成", description: "海报、插画、产品图" },
                    { type: CanvasNodeType.Video, icon: <Video />, title: "视频生成", description: "短片、动态广告、动画" },
                    { type: CanvasNodeType.Audio, icon: <Music2 />, title: "音频生成", description: "配音、音乐、音效" },
                ];
                else if (target.location === "canvas.toolbar") choices = [
                    { type: CanvasNodeType.Text, title: "文本", icon: <Type /> },
                    { type: CanvasNodeType.Image, title: "图片", icon: <ImageIcon /> },
                    { type: CanvasNodeType.Video, title: "视频", icon: <Video /> },
                    { type: CanvasNodeType.Audio, title: "音频", icon: <Music2 /> },
                    { type: CanvasNodeType.Group, title: "新建空组", icon: <Group /> },
                ];
                else if (target.location === "canvas.create") choices = listNodeDefinitions().filter((definition) => (getNodePluginId(definition.type) !== "builtin") === Boolean(target.extensions));
                else if (target.location === "canvas.extensions") choices = listNodeDefinitions().filter((definition) => getNodePluginId(definition.type) !== "builtin");
                else return items;
                const position = "position" in target ? target.position : undefined;
                const connection = target.location === "canvas.connectionCreate" ? { nodeId: target.nodeId, handleType: target.handleType } : undefined;
                const actions: PluginMenuItem[] = choices.flatMap((choice) => {
                    const definition = getNodeDefinition(choice.type);
                    if (!definition) return [];
                    return [{
                        id: `create:${choice.type}`, type: "action", title: choice.title, icon: choice.icon, description: choice.description, hidden: choice.showInCreateMenu === false,
                        run: () => {
                            if (getNodeDefinition(choice.type) !== definition) throw new PluginError("PLUGIN_INACTIVE");
                            const placement = { ...(position ?? getCanvasCenter()) };
                            if (target.location === "canvas.connectionCreate" && target.alignLeft) placement.x += definition.defaultSize.width / 2;
                            return ctx.commands.execute(nodeCreate, { type: choice.type, position: placement, connection }, { scope: canvas.scope });
                        },
                    }];
                });
                if (target.location === "canvas.extensions") {
                    return [...actions, ...items.map((item): PluginMenuItem => {
                        if (item.type !== "action" || item.id !== "panel:codex-art:generation") return item;
                        return {
                            ...item,
                            icon: <Sparkles />,
                            description: "新建图片节点，用本机 Codex 生成",
                            run: async () => {
                                canvas.signal.throwIfAborted();
                                const config = useConfigStore.getState().config;
                                const group = config.channels.flatMap((channel) => channel.groups).find((entry) =>
                                    entry.models.some((model) => model.capability === "image" && model.scriptId === "local-codex-image" && model.name === "Codex 生图"));
                                const model = group && encodeGroupModel(group.id, "Codex 生图");
                                if (!model || getModelConfigIssue(config, model, listCallScripts())) return item.run();
                                const node = createCanvasNode(CanvasNodeType.Image, position ?? getCanvasCenter(), { model });
                                node.title = item.title;
                                await canvas.transact([{ type: "add_node", node }], { selection: { nodeIds: [node.id], connectionId: null }, signal: canvas.signal });
                                await ctx.commands.execute(nodeOpenPanel, { nodeId: node.id }, { scope: canvas.scope, signal: canvas.signal });
                            },
                        };
                    })];
                }
                if (target.location !== "canvas.toolbar") return [...actions, ...items];
                const index = items.findIndex((item) => item.id === "builtin:create:separator") + 1;
                return [...items.slice(0, index), ...actions, ...items.slice(index)];
            },
        },
    });
}
