/** 老版本自动命名只改变显示，不批量改写已保存的项目标题。 */
export function canvasDisplayTitle(title?: string) {
    if (!title?.trim() || title === "未命名画布") return "画布";
    return title.replace(/^无限画布 (\d+)$/, "画布 $1");
}
