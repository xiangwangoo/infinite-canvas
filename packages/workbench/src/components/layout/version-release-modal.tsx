import type { CSSProperties } from "react";
import { Dialog } from "radix-ui";
import { ListChecks, X } from "lucide-react";

import "./version-release-modal.css";

function getTagColor(type: string) {
    if (type === "新增" || type === "Added") return "green";
    if (type === "修复" || type === "Fixed") return "red";
    if (type === "调整" || type === "Changed") return "blue";
    if (type === "文档" || type === "Docs") return "purple";
    return "default";
}

type VersionReleaseModalProps = {
    className?: string;
    style?: CSSProperties;
};

export function VersionReleaseModal({ className, style }: VersionReleaseModalProps) {
    const releases = __APP_RELEASES__;
    return (
        <Dialog.Root>
            <Dialog.Trigger asChild>
                <button type="button" title="Limitless 更新日志" aria-label="Limitless 更新日志" style={style}
                    className={className || "inline-flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-stone-600 transition hover:bg-black/5 hover:text-stone-950 dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-white"}>
                    <ListChecks aria-hidden className="size-4" />
                    <span className="hidden sm:inline">更新日志</span>
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[1000] bg-black/45" />
                <Dialog.Content aria-describedby={undefined}
                    className="workbench-dialog fixed left-1/2 top-1/2 z-[1000] flex max-h-[calc(100dvh_-_16px)] w-[calc(100%_-_16px)] max-w-[680px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-[8px] bg-(--workbench-elevated-panel) px-6 py-5 text-(--workbench-elevated-text) outline-none focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-primary">
                    <Dialog.Close aria-label="关闭" className="absolute right-3 top-3 grid size-8 cursor-pointer place-items-center rounded text-current/50 transition hover:bg-muted hover:text-current">
                        <X aria-hidden className="size-5" />
                    </Dialog.Close>
                    <Dialog.Title className="mb-4 shrink-0 text-base font-semibold leading-6">Limitless 更新日志</Dialog.Title>
                    <div role="region" aria-label="Limitless 更新记录" tabIndex={0} className="min-h-0 max-h-[56vh] overflow-y-auto pr-2">
                        <ol className="release-timeline">
                            {releases.map((release) => (
                                <li key={release.version}>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm font-semibold text-stone-950 dark:text-stone-100">{release.version === "Unreleased" ? "未发布" : release.version}</span>
                                        <span className="text-xs text-stone-500 dark:text-stone-400">{release.date}</span>
                                    </div>
                                    <div className="mt-2 space-y-1.5">
                                        {release.items.map((item, index) => (
                                            <div key={`${release.version}-${index}`} className="flex items-start gap-2 text-sm leading-6 text-stone-700 dark:text-stone-300">
                                                <span className="release-tag" data-tone={getTagColor(item.type)}>{item.type}</span>
                                                <span className="min-w-0 flex-1">{item.content}</span>
                                            </div>
                                        ))}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
