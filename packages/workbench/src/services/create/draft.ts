import type { AgentGenerationOptions } from "@workbench/lib/agent/create-generation-options";
import type { CreateMode } from "@workbench/services/create/logs";

export type PendingCreateDraft = {
    type: CreateMode;
    files: File[];
    agentOptions?: AgentGenerationOptions;
};

let pending: PendingCreateDraft | undefined;

export function stageCreateDraft(draft: PendingCreateDraft) {
    pending = draft;
}

export function takeCreateDraft() {
    const current = pending;
    pending = undefined;
    return current;
}
