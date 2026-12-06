import { reviewedCoverCategories } from "./prompt-cover-categories";

// 展示分类按用途而非来源。来源和作者仍保留在详情中。
export const PEOPLE_CATEGORY = "人物与肖像";
export const FIGURE_CATEGORY = "手办与潮玩";
const ILLUSTRATION_CATEGORY = "角色与插画";
const figures = /手办|潮玩|公仔|摇头娃娃|毛线编织娃娃|黏土人偶|乐高人偶|泡泡玛特|盲盒(?:角色|玩具|公仔|头像)|\b(?:action figures?|bobbleheads?|funko pop|crocheted (?:yarn )?dolls?|collectible figurines?|toy figurines?|lego minifigures?)\b/i;
const figureCategoryTitle = /^3d\s*[/／]\s*手办\s*[/／]\s*潮玩$/i;
const categoryOverrides = new Map([
    ["banana-prompt-quicker:ce468f6b3972702d", PEOPLE_CATEGORY], // 虚拟试妆
    ["banana-prompt-quicker:1699614011ced3a4", PEOPLE_CATEGORY], // 东京街头
    ["banana-prompt-quicker:060fdf1a979887b1", PEOPLE_CATEGORY], // 登山照
    ["banana-prompt-quicker:17fd35339e2de780", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:92dc50207034ccdb", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:6a93046f610e4b63", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:382eca27a5437742", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:1599158872b9d7fd", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:488547eff944c8aa", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:2cb0dc15b494cc89", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:1ac6701c9976158d", PEOPLE_CATEGORY],
    ["banana-prompt-quicker:a8188124105e4142", ILLUSTRATION_CATEGORY],
    ["banana-prompt-quicker:acd72a8e0053a407", ILLUSTRATION_CATEGORY],
    ["banana-prompt-quicker:6bdd9d09be167a7a", ILLUSTRATION_CATEGORY],
    ["davidwu-gpt-image2-prompts:2dfe70c43208f52b", PEOPLE_CATEGORY], // 电梯单人写真，来源泛称社交媒体海报
    ["davidwu-gpt-image2-prompts:96061e92f58e4bdc", ILLUSTRATION_CATEGORY], // 扁平卡通贴纸
    ["awesome-gpt4o-image-prompts:a6c179a39c7a6138", FIGURE_CATEGORY], // 3D Q 版展示卡
    ["davidwu-gpt-image2-prompts:19581e27de7ced00", FIGURE_CATEGORY], // 手机破屏立体人偶效果
]);
const groupPortrait = /合照|合影|双人|搭档|群像|全家福|亲子|情侣|婚纱|夫妻|闺蜜|母女|父子|\b(?:couple|family portrait|group photo|duo)\b/i;
const peopleUse = [
    ["日常与街拍", /日常|街拍|抓拍|快照|街头|生活|自拍|旅行|纪实|回眸|漫游|\b(?:candid|street portrait|selfie|lifestyle|snapshot)\b/i],
    ["时尚与妆造", /穿搭|西装|时装|服装|时尚|妆容|妆面|美妆|红唇|影棚|棚拍|妆发|礼服|秀场|古风|汉服|和服|旗袍|唐装|宋制|古装|\b(?:fashion|lookbook|makeup|studio lighting|period costume)\b/i],
    ["创意人像", /拼贴|拼版|三联|四格|九格|剪影|多重曝光|双重曝光|梦幻|超现实|舞台|概念|换装|换脸|换妆|人物替换|\b(?:surreal|collage|double exposure|silhouette|face swap)\b/i],
] as const;
export const promptPeopleTags: readonly string[] = ["人像写真", ...peopleUse.map(([label]) => label)];
const personTitle = /人物|人像|肖像|写真|自拍|证件照|商务照|形象照|全家福|合影|合照|婚纱照|街拍|人脸|妆容|穿搭|换装|换脸|女子|女性|女人|女孩|少女|女生|女士|女郎|男生|男士|男子|男人|男孩|少年|青年|老人|模特|人物特写|情侣|闺蜜|亲子|名人|头像|\b(?:portraits?|headshots?|selfies?|women|woman|man|men|person|people|girl|boy|couple|human subject|runway model|lookbook|face swap|fashion editorial)\b/i;
const personInBody = /(?:(?:主体|主角)(?:是|为|[：:])|画面(?:中央|中心)(?:是|为|站着|坐着)|(?:描绘|拍摄|聚焦|特写|呈现|刻画|生成)(?:着|一张|一个|一位|一名)?).{0,18}(?:女子|女孩|女人|女性|男子|男性|男孩|男人|青年|少女|少年|人物|模特|人像|肖像|男士|女士)|一(?:位|名)[^。；;\n]{0,24}(?:女子|女性|男子|男性|少女|少年|青年|模特).{0,42}(?:侧脸|回眸|站在|坐在|身穿|注视|凝视|特写)|\b(?:portrait|headshot|close[- ]up(?: shot)?) (?:of|on) (?:an? |the )?.{0,32}\b(?:woman|man|girl|boy|person|couple|human|model)\b|\b(?:subject (?:is|:)|a (?:photo|photograph|selfie) of) .{0,35}\b(?:woman|man|girl|boy|person|couple|human|model)\b/i;
const notHumanFocus = /(?:动物|小鸭|兔子|猫咪|狗狗|企鹅|宠物|水獭|青蛙|恐龙|熊猫|仓鼠|机器人|雕塑|雕像|人偶|手办|盲盒|玩偶|公仔|玩具|摆件|别针|乐高|卡牌|百科|硬币|飞鸟|追猫|(?:商品|产品).*(?:广告|主图)|证件页面|游戏截图|主播界面|视频模板|\b(?:animal|rabbit|cat|dog|pet|statue|sculpture|figurine|toy|robot) (?:portrait|avatar|headshot)\b)/i;
const characterFocus = /动漫|漫画|卡通|二次元|手绘|插图|插画|绘本|线稿|像素画|像素风|油画|水彩|水墨画|角色设定|分镜|四格|皮克斯|q\s*版|\b(?:chibi|anime|manga|comics?|character sheet|storyboard|cartoon|illustration|watercolou?r|oil painting|pixel art)\b/i;
const realCharacterOutput = /(?:转(?:为|成)?|还原(?:为|成)?|变成|改成).{0,8}(?:真人|真实人像|真实人物|真实女性|真实男性|写实照片)|真人化|\b(?:live[- ]action|turn .{0,30} into (?:a )?(?:photo|real person))\b/i;
const cosplayPhoto = /(?:真人|cosplay|coser).{0,14}(?:摄影|写真|棚拍|photoshoot|photography)/i;
const illustratedOutput = /(?:生成|绘制|创作|画出|转成|变成)[^。；;\n]{0,24}(?:插画|插图|漫画|绘本|水彩画|油画|二次元风格)|(?:风格|媒介)\s*[:：][^。；;\n]{0,20}(?:插画|动漫|卡通|日本动画|水彩|油画)|\b(?:create|draw|generate|illustrate|render) (?:an? )?(?:(?:\w+)[ -]){0,5}(?:illustration|anime artwork|comic strip|watercolou?r painting|oil painting|cartoon)\b/i;
const illustrationTag = /^(?:动漫\s*[/／]\s*插画|插画|动漫|漫画|卡通|二次元|手绘|illustration|anime|manga|cartoon|comics?|pixel art)$/i;
const photography = /摄影|写真|拍摄|胶片|照片|影棚|\b(?:photography|photograph|photoshoot|photo shoot|editorial|film still)\b/i;
const namedPortrait = /人像|肖像|人物摄影|人像摄影|写真摄影|棚拍人像|\b(?:portrait|portraiture|fashion portrait|portrait photography)\b/i;
const objectPortrait = /(?:商品|产品|静物)(?:肖像|人像|写真)|\b(?:product|still[- ]life) portrait\b/i;
const groups = [
    [ILLUSTRATION_CATEGORY, /动漫|漫画|插画|像素画|像素风|手绘|故事绘本|二次元|角色|人物设定|表情包|卡通|玩偶|分镜|character|illustration|comic|anime|cartoon|storyboard/i],
    ["商品与广告", /商品|产品|品牌|电商|广告|礼盒|包装|饮品|美食|菜谱|菜单|商业|product|advertis|branding|packaging|e-commerce|food|perfume/i],
    ["海报与排版", /海报|平面设计|封面|杂志|报纸|字体|排版|版式|传单|邀请函|展板|壁纸|贴纸|拼贴|poster|typography|magazine|layout|book cover|collage/i],
    ["图解与教学", /信息图|知识卡|卡片|思维导图|流程图|讲义|教程|科普|图解|数据图|学习|解题|解剖|考试|总结|手账|图鉴|教材|地图|图表|infographic|diagram|mind map|tutorial|lesson|timeline/i],
    ["场景与建筑", /风景|景观|建筑|室内|房间|城市|街景|村庄|自然|园林|庭院|户外|场景|旅行|空间设计|landscape|architecture|cityscape|interior|environment concept|street scene|scenery/i],
    ["界面与图标", /界面|网页|图标|应用设计|网站|仪表盘|小组件|标识|标志|ui\b|ux\b|dashboard|favicon|logo|icon|web design|interface/i],
    ["修图与调色", /修图|滤镜|调色|老照片|照片修复|上色|背景替换|改背景|去水印|retouch|restor(e|ation)|color grading|photo editing|background removal/i],
] as const;
const fallback = "其他";
const DESIGN_CATEGORY = "海报与设计";
const sceneCategory = "场景与建筑";
export const promptCategoryOrder: readonly string[] = [PEOPLE_CATEGORY, ILLUSTRATION_CATEGORY, "商品与广告", DESIGN_CATEGORY, fallback];

const mergedCategories = new Map<string, string>([
    [FIGURE_CATEGORY, ILLUSTRATION_CATEGORY],
    ["海报与排版", DESIGN_CATEGORY],
    ["图解与教学", DESIGN_CATEGORY],
    ["界面与图标", DESIGN_CATEGORY],
    [sceneCategory, fallback],
    ["修图与调色", fallback],
]);

const styleTags = [
    ["摄影", /摄影|photoshoot|photography|照片/i],
    ["写实", /写实|photoreal|realistic/i],
    ["插画", /插画|手绘|illustration/i],
    ["动漫", /动漫|漫画|anime|comic/i],
    ["3D", /3d|三维|立体/i],
    ["国风", /国风|中式|水墨|古风|chinese style/i],
    ["复古", /复古|胶片|vintage|retro/i],
    ["极简", /极简|简约|minimal/i],
    ["电影感", /电影感|cinematic|电影/i],
    ["参考图", /参考图|reference image/i],
] as const;
export const promptStyleOrder: readonly string[] = styleTags.map(([label]) => label);

type Signals = { id?: string; sourceId?: string; title: string; prompt?: string; description?: string; tags: string[]; referenceImageUrls?: string[] };
const handle = /[@＠]/;

function semanticText(value = "") {
    return value.replace(/\bportrait\s+(orientation|format|aspect ratio|ratio|mode|layout)\b|竖版肖像比例/gi, "");
}

export function classifyPrompt(item: Signals) {
    const reviewed = item.sourceId && item.id ? reviewedCoverCategories.get(item.sourceId + ":" + item.id) : undefined;
    if (reviewed) return reviewed;
    const category = classifyPromptDetail(item);
    return mergedCategories.get(category) ?? category;
}

const sceneSubject = /建筑(?:设计|群|渲染|效果图|外观)|室内设计|空间设计|园林设计|景观设计|家居设计|风光摄影|空镜|无人街景|\b(?:architectural visualization|interior design|landscape photography|empty street|no people)\b/i;
const openingPerson = /^(?:.{0,55}?[：:]\s*)?(?:(?:an?|the)\s+)?(?:[a-z'-]+\s+){0,10}(?:woman|man|women|female model|male model)\b|^(?:.{0,45}?[：:]\s*)?(?:(?:一位|一名|一个|两位|两名).{0,12})?(?:成年|年轻|中年|模特|女子|女性|男子).{0,20}(?:女人|女人物|女性|男子|模特|站|坐|穿|回眸|侧脸|走|倚)/i;

function isFigure(item: Signals, title: string, body: string) {
    return (item.id != null && categoryOverrides.get(item.id) === FIGURE_CATEGORY)
        || (!figureCategoryTitle.test(title) && figures.test(title) && !/打光参考|锁定.{0,10}姿势/.test(title))
        || (item.tags.some((tag) => figureCategoryTitle.test(tag)) && figures.test(body));
}

function classifyPromptDetail(item: Signals) {
    const override = item.id && categoryOverrides.get(item.id);
    if (override) return override;
    const title = semanticText(item.title).replace(/^(?:个人资料\s*\/\s*头像|(?:产品营销|电商主图|社交媒体帖子|youtube 缩略图|图像模板))\s*[-:：]\s*/i, "");
    const description = semanticText(item.description);
    const body = semanticText(item.prompt).slice(0, 420);
    const tags = item.tags.filter((tag) => !handle.test(tag));
    if (isFigure(item, title, body)) return FIGURE_CATEGORY;
    // 按最终成图的媒介归类，而不是按画面中是否有人。
    if (realCharacterOutput.test(title) || cosplayPhoto.test(title)) return PEOPLE_CATEGORY;
    if (item.sourceId === "meigen-local-portraits" && tags[0] === "商品与广告") return "商品与广告";
    if (characterFocus.test(title) || illustratedOutput.test(description) || illustratedOutput.test(body)
        || (!photography.test(title) && tags.some((tag) => illustrationTag.test(tag)))) return ILLUSTRATION_CATEGORY;

    const output = groups.find(([label, pattern]) => label !== ILLUSTRATION_CATEGORY && label !== sceneCategory && pattern.test(title));
    const namedPerson = !notHumanFocus.test(title) && !objectPortrait.test(title) && personTitle.test(title);
    const statedPerson = personInBody.test(description) || personInBody.test(body) || openingPerson.test(body)
        || (photography.test(title) && (tags.some((tag) => namedPortrait.test(tag)) || namedPortrait.test(description)));
    const curatedPortrait = item.sourceId === "meigen-local-portraits" && tags.includes("女性人像");
    if (namedPerson || (!output && !notHumanFocus.test(title) && !objectPortrait.test(title) && !sceneSubject.test(title)
        && (statedPerson || curatedPortrait))) return PEOPLE_CATEGORY;
    let category: string = fallback;
    let best = 0;
    for (const [label, pattern] of groups) {
        // 标题定主题；标签和简介补充，不用正文里的偶然用词（如人像构图）抢分类。
        const score = (pattern.test(title) ? 5 : 0) + (tags.some((tag) => pattern.test(tag)) ? 3 : 0) + (pattern.test(description) ? 1 : 0);
        if (score > best) { category = label; best = score; }
    }
    return category;
}

export function curatedPromptTags(item: Signals, category: string) {
    const tags = item.tags.filter((tag) => !handle.test(tag));
    const text = item.title.replace(/^个人资料\s*\/\s*头像\s*[-:：]\s*/, "");
    const context = [text, item.description?.slice(0, 110) ?? ""].join(" ");
    const types = category === PEOPLE_CATEGORY
        ? peopleUse.filter(([, pattern]) => pattern.test(context)).map(([label]) => label)
        : [];
    const isHeadshot = /头像|证件照|商务照|职业照|形象照|\b(?:headshot|profile picture|passport photo)\b/i.test(item.title);
    return [
        ...(category === PEOPLE_CATEGORY && (!types.length || isHeadshot || groupPortrait.test(context)) ? ["人像写真", ...types] : types),
        ...(category === ILLUSTRATION_CATEGORY && isFigure(item, text, item.prompt?.slice(0, 420) ?? "") ? [FIGURE_CATEGORY] : []),
        ...styleTags.filter(([label, pattern]) =>
            (label === "参考图" && Boolean(item.referenceImageUrls?.length)) || pattern.test(item.title) || tags.some((tag) => pattern.test(tag)),
        ).map(([label]) => label),
    ];
}

export function promptCategoryRank(category: string) {
    const index = promptCategoryOrder.indexOf(category);
    return index === -1 ? promptCategoryOrder.length : index;
}
