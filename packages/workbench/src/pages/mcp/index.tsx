import { ConfigExternalAgent } from "@workbench/components/layout/config-external-agent";

export default function McpPage() {
    return <main className="workbench-tab-scroll h-full min-w-0 overflow-y-auto py-6 lg:py-8" aria-labelledby="mcp-title">
        <div className="workbench-tab-content">
            <header className="mb-6">
                <h1 id="mcp-title" className="text-2xl font-semibold">MCP</h1>
                <p className="mt-1 text-sm text-muted-foreground">通过 MCP 让 Codex、Claude Code 等 AI 助手连接本地画布。</p>
            </header>
            <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6" aria-label="MCP 配置">
                <ConfigExternalAgent />
            </section>
        </div>
    </main>;
}
