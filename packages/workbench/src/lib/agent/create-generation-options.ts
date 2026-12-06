import type { CreateKind } from "@workbench/services/create/logs";
import type { AiConfig } from "@workbench/stores/use-config-store";

export const agentOptionKeys = {
    image: ["quality", "size", "count", "background"],
    video: ["vquality", "videoSize", "videoSeconds", "videoGenerateAudio", "videoWatermark", "videoMode"],
    audio: ["audioVoice", "audioFormat", "audioSpeed", "audioInstructions"],
} as const satisfies Record<CreateKind, readonly (keyof AiConfig)[]>;

type AgentOptionKey = (typeof agentOptionKeys)[CreateKind][number];
export type AgentGenerationOptions = Partial<Pick<AiConfig, AgentOptionKey>>;

export function pickAgentGenerationOptions(options: AgentGenerationOptions | undefined, kind: CreateKind): AgentGenerationOptions {
    const picked: AgentGenerationOptions = {};
    for (const key of agentOptionKeys[kind]) {
        const value = options?.[key];
        if (typeof value === "string") picked[key] = value;
    }
    return picked;
}
