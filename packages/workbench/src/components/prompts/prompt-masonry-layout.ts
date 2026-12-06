const gap = 16;

export type PromptCardSize = { width: number; height: number };

export function promptMasonryLayout(width: number, cards: readonly (PromptCardSize | undefined)[]) {
    const columns = width >= 900 ? 4 : width >= 680 ? 3 : width >= 450 ? 2 : 1;
    const cardWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
    const bottoms = Array<number>(columns).fill(0);
    const positions = cards.map((card) => {
        // 没有预览且被隐藏的卡片不占列高；未测量时使用图片占位的 3:4 比例。
        if (card?.height === 0) return { top: 0, left: 0 };
        const column = bottoms.indexOf(Math.min(...bottoms));
        const top = bottoms[column];
        const height = card?.width ? card.height * cardWidth / card.width : cardWidth * 4 / 3;
        bottoms[column] = top + height + gap;
        return { top, left: column * (cardWidth + gap) };
    });
    return { cardWidth, height: Math.max(0, Math.max(...bottoms) - gap), positions };
}
