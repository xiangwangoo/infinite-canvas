import { BookOpen, Folder, FolderKanban, WandSparkles } from "lucide-react";

export const navigationTools = [
    {
        slug: "canvas",
        label: "项目",
        icon: FolderKanban,
    },
    {
        slug: "create",
        label: "创作",
        icon: WandSparkles,
    },
    {
        slug: "assets",
        label: "资产",
        icon: Folder,
    },
    {
        slug: "prompts",
        label: "提示词",
        icon: BookOpen,
    },
] as const;
