import { FIGURE_CATEGORY, PEOPLE_CATEGORY, promptCategoryRank, promptPeopleTags } from "./prompt-taxonomy";

type CatalogItem = {
    id: string;
    sourceId: string;
    title: string;
    prompt: string;
    description?: string;
    category: string;
    tags: string[];
    coverUrl: string;
    referenceImageUrls: string[];
    restricted?: boolean;
};

// 从内置来源选的参考样例。同一用途保留不同题材，不按来源或发布时间霸占前排。
const editorialPicks = [
    "证件照", "春日樱花回眸电影人像", "岩石上休闲肖像", "北极光下孤独女子三联画",
    "时尚编辑黑白肖像", "男士时尚杂志大片拍摄", "街头风格肖像", "窗边日系胶片女孩",
    "复古巴士上的红风衣女郎", "彼岸花丛中的红妆女子", "两位身着汉服的女子漫步于雾气缭绕的宫殿大厅",
    "同一人脸十二款发型 Lookbook", "服装参考人像", "换装越南奥黛风艺术照",
    "日韩咖啡馆情侣写真", "黄金时刻情侣肖像", "楼梯时尚女性拼贴",
    "渐变玻璃风格 PPT", "城市海报艺术生成", "德国水彩地图，附带各州名称", "电商 App 首页",
    "玻璃材质重渲染", "迷你 3D 风格建筑", "六宫格柠檬饮料微缩广告", "Q 版角色卡",
    "可爱毛线编织娃娃", "定制动漫手办", "自拍生成摇头娃娃", "自拍转摇头公仔", "透视3D破屏效果", "扁平贴纸设计",
];
const featuredExcluded = new Set(["banana-prompt-quicker:00e13f44d3267bc4"]); // 商务照，完整库保留
// 首页手选名单按截图顺序排列。只置顶指定记录，保留来源分级，不改自动入选规则。
const pinnedHighlights = new Map([
    "ce468f6b3972702d", "17fd35339e2de780", "92dc50207034ccdb",
    "6a93046f610e4b63", "382eca27a5437742", "a8188124105e4142",
    "1599158872b9d7fd", "488547eff944c8aa", "2cb0dc15b494cc89",
    "1ac6701c9976158d", "acd72a8e0053a407", "6bdd9d09be167a7a",
    "060fdf1a979887b1", "1699614011ced3a4",
].map((id, index) => [`banana-prompt-quicker:${id}`, index]));
const additionalHighlights = new Set([
    "banana-prompt-quicker:121a61d8c33a8159",
    "youmind-nano-banana-pro:30bb5377676cfb6c",
    "youmind-gpt-image-2:e36e4e12db8f48f0",
    "freestylefly-gpt-image-2:23e8b0175874e1bb",
    "freestylefly-gpt-image-2:9644294ac4ffb309",
    "banana-prompt-quicker:392b8f2d6c322fcf",
    "youmind-gpt-image-2:c5f25487b800f1f1",
    "banana-prompt-quicker:e1945b0248296994",
    "banana-prompt-quicker:f842d07116469a5e",
    "davidwu-gpt-image2-prompts:b7a56873cd771f2c",
    "youmind-nano-banana-pro:61c39285ea1bbb44",
    "davidwu-gpt-image2-prompts:6e4001871c0cf27c",
]);
const featuredPortraits = new Set([
    "davidwu-gpt-image2-prompts:2dfe70c43208f52b", // 电梯写真
    "banana-prompt-quicker:45a0dca78efe8c88", // 时尚人像拼贴大片
    "banana-prompt-quicker:ee196ea809a914eb", // 新古典高时尚女性肖像
    "banana-prompt-quicker:463cb711cdcdbc40", // 艺术画廊女性凝视肖像
]);

function titleKey(title: string) {
    return title.normalize("NFKC").toLowerCase()
        .replace(/^(?:个人资料\s*\/\s*头像|图像模板|产品营销|电商主图|youtube 缩略图)\s*[-:：]\s*/i, "")
        .replace(/^(?:(?:gpt image(?: [\d.]+)?|nano banana(?: pro| 2)?)(?:\s*提示词)?[\s:：-]*)/i, "")
        .replace(/(?:提示词|[（(]json[）)])$/i, "")
        .replace(/[^\p{L}\p{N}]+/gu, "");
}

const preferredTitles = new Set(editorialPicks.map(titleKey));
const genericTitle = /^(?:图像模板|古风历史|头像肖像|头像|插画|手绘|海报|摄影|写实|风景|3demoji|低多边形|照片|poster|illustration|capsule|lowpoly)$/i;
const hasPreview = (item: CatalogItem) => [item.coverUrl, ...item.referenceImageUrls].some((url) => url.trim());
const relatedPortraits = [/女子抱着.*猫/, /昭和复古.*(?:花卉|碎花).*裙/];
const adultWoman = /成年女|女性|女人|女郎|女子|女士|女模特|\b(?:adult woman|woman|women|female model)\b/i;
const youngSubject = /未成年|幼女|年幼|少女|校服|中学生|女童|小女孩|\b(?:minor|teen(?:age|ager)?|schoolgirl|child|underage|young girl)\b/i;
const expressiveFashion = /时尚大片|时装编辑|时尚摄影|性感|妩媚|魅惑|黑色蕾丝|吊带裙|露肩|礼服|泳装|比基尼|旗袍|\b(?:fashion editorial|sensual|glamour|sultry|evening gown|off-shoulder|swimwear|bikini|slip dress)\b/i;
const glamourStyling = /性感|妩媚|魅惑|美背|露背|露肩|吊带裙|泳装|比基尼|\b(?:sensual|glamour|sultry|backless|off-shoulder|swimwear|bikini|slip dress)\b/i;

function fashionPortraitScore(item: CatalogItem) {
    if (item.category !== PEOPLE_CATEGORY) return 0;
    if (featuredPortraits.has(item.id)) return 20;
    const summary = [item.title, item.description?.slice(0, 160), item.prompt.slice(0, 420)].join(" ");
    if (!adultWoman.test(summary) || youngSubject.test(summary) || !expressiveFashion.test(summary)) return 0;
    return 1 + Number(expressiveFashion.test(item.title)) * 2 + Number(adultWoman.test(item.title))
        + Number(glamourStyling.test(summary)) * 3;
}

function qualityScore(item: CatalogItem) {
    const title = titleKey(item.title);
    return Number(pinnedHighlights.has(item.id)) * 200
        + Number(preferredTitles.has(title)) * 100
        + Number(hasPreview(item)) * 10
        + Number(title.length >= 6 && !genericTitle.test(title)) * 4
        + Number(item.prompt.length >= 100) * 3
        + Number(Boolean(item.description?.trim()));
}

export function rankPromptCatalog<T extends CatalogItem>(items: T[], builtIn: Set<string>, preferredSource?: string): T[] {
    const priority = (item: CatalogItem) => Number(item.sourceId === preferredSource);
    const originals = items.filter((item) => !builtIn.has(item.sourceId));
    const keys = new Set<string>();
    const catalog = items.filter((item) => builtIn.has(item.sourceId))
        .map((item) => ({ item, score: qualityScore(item) }))
        .sort((a, b) => priority(b.item) - priority(a.item) || (priority(a.item) ? 0 : b.score - a.score))
        .filter(({ item }) => {
            const title = titleKey(item.title);
            const prompt = item.prompt.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
            const identifiers = ["prompt:" + prompt
                .replace(/^(?:提示词|prompt)[：:]\s*/i, "")
                .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")];
            if (title.length >= (item.tags.includes(FIGURE_CATEGORY) ? 6 : 7) && !genericTitle.test(title)) identifiers.push("title:" + item.category + ":" + title);
            if (item.coverUrl) identifiers.push("cover:" + item.coverUrl);
            if (identifiers.some((key) => keys.has(key))) return false;
            identifiers.forEach((key) => keys.add(key));
            return true;
        })
        .map(({ item }) => item);
    return [...originals, ...catalog].sort((a, b) => promptCategoryRank(a.category) - promptCategoryRank(b.category) || priority(b) - priority(a));
}

export function selectPromptHighlights<T extends CatalogItem>(items: T[], builtIn: Set<string>) {
    const counts = new Map<string, number>();
    const people = new Map<string, T[]>();
    const usedPortraitConcepts = new Set<RegExp>();
    const ranked = items.map((item) => ({ item, score: fashionPortraitScore(item) }));
    const pinned = items.filter((item) => pinnedHighlights.has(item.id) && hasPreview(item))
        .sort((a, b) => (pinnedHighlights.get(a.id) ?? 0) - (pinnedHighlights.get(b.id) ?? 0));
    const extra = items.filter((item) => additionalHighlights.has(item.id) && !item.restricted && hasPreview(item));
    const extraIds = new Set(extra.map((item) => item.id));
    const frontPeople: T[] = [];
    const selected = ranked.sort((a, b) => b.score - a.score).filter(({ item, score }) => {
        if (pinnedHighlights.has(item.id) || extraIds.has(item.id)) return false;
        // 精选仅限制内置库。自行添加的提示词来源不会被隐藏或削减。
        if (!builtIn.has(item.sourceId)) return true;
        if (featuredExcluded.has(item.id) || item.restricted || !hasPreview(item) || item.prompt.trim().length < 24) return false;
        if (item.category === PEOPLE_CATEGORY) {
            const type = item.tags.find((tag) => promptPeopleTags.includes(tag)) ?? "人像写真";
            const bucket = people.get(type) ?? [];
            const concept = relatedPortraits.find((pattern) => pattern.test(item.title));
            if (bucket.length >= 6 || (concept && usedPortraitConcepts.has(concept))) return false;
            if (concept) usedPortraitConcepts.add(concept);
            bucket.push(item);
            people.set(type, bucket);
            if (score && frontPeople.length < 10) frontPeople.push(item);
            return false;
        }
        const count = counts.get(item.category) ?? 0;
        if (count >= (item.category === "其他" ? 5 : 9)) return false;
        counts.set(item.category, count + 1);
        return true;
    }).map(({ item }) => item);
    const orderedPeople: T[] = [...frontPeople];
    for (let row = 0; row < 6; row++) {
        for (const bucket of people.values()) {
            const item = bucket[row];
            if (item && orderedPeople.length < 36 && !orderedPeople.includes(item)) orderedPeople.push(item);
        }
    }
    return [...pinned, ...extra, ...orderedPeople, ...selected].sort((a, b) => promptCategoryRank(a.category) - promptCategoryRank(b.category));
}
