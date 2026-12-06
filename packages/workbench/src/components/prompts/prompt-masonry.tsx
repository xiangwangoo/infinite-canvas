import { useLayoutEffect, useRef, useState } from "react";

import { PromptCard } from "@workbench/components/prompts/prompt-card";
import type { Prompt } from "@workbench/services/api/prompts";
import { promptMasonryLayout, type PromptCardSize } from "./prompt-masonry-layout";

const cardKey = (item: Prompt) => `${item.sourceId}:${item.id}`;

/** 按实际高度放入最短的一列，更新位置时保留卡片和已加载的图片。 */
export function PromptMasonry({ items, onOpen, onCopy, onSave, hideMissingPreview = false }: { items: Prompt[]; onOpen: (item: Prompt) => void; onCopy: (item: Prompt) => void; onSave: (item: Prompt) => void; hideMissingPreview?: boolean }) {
    const gallery = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const [sizes, setSizes] = useState<Record<string, PromptCardSize>>({});
    useLayoutEffect(() => {
        const container = gallery.current;
        if (!container) return;
        setWidth(container.clientWidth);
        const observer = new ResizeObserver((entries) => {
            for (const { target, contentRect } of entries) {
                if (target === container) setWidth(contentRect.width);
            }
            setSizes((current) => {
                let next = current;
                for (const { target, contentRect } of entries) {
                    const key = (target as HTMLElement).dataset.masonryKey;
                    if (!key) continue;
                    const { width, height } = contentRect;
                    if (!width || (current[key]?.width === width && current[key]?.height === height)) continue;
                    if (next === current) next = { ...current };
                    next[key] = { width, height };
                }
                return next;
            });
        });
        observer.observe(container);
        for (const card of container.children) observer.observe(card);
        return () => observer.disconnect();
    }, [items]);

    const layout = promptMasonryLayout(width, items.map((item) => sizes[cardKey(item)]));
    return <div ref={gallery} className="relative min-w-0" style={{ height: layout.height }}>
        {items.map((item, index) => <div key={cardKey(item)} data-masonry-key={cardKey(item)} className="absolute"
            style={{ ...layout.positions[index], width: width ? layout.cardWidth : "100%" }}>
            <PromptCard item={item} hideMissingPreview={hideMissingPreview} onOpen={() => onOpen(item)} onCopy={() => onCopy(item)} onSave={() => onSave(item)} />
        </div>)}
    </div>;
}
