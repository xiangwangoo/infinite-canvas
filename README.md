<p align="center">
  <img src="assets/readme/logo.svg" width="96" height="96" alt="无限画布 Logo">
</p>

<h1 align="center">无限画布</h1>

<p align="center">
  <a href="https://github.com/xiangwangoo/infinite-canvas/stargazers"><img src="https://img.shields.io/github/stars/xiangwangoo/infinite-canvas?style=flat-square&amp;logo=github" alt="GitHub Stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f97316?style=flat-square" alt="MIT License"></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-7-646cff?style=flat-square&amp;logo=vite&amp;logoColor=white" alt="Vite 7"></a>
  <a href="https://reactrouter.com/"><img src="https://img.shields.io/badge/React_Router-7-ca4245?style=flat-square&amp;logo=reactrouter&amp;logoColor=white" alt="React Router 7"></a>
</p>

<p align="center">
  <a href="#这个版本改了什么">版本特色</a> · <a href="#核心功能">核心功能</a> · <a href="#快速开始">快速开始</a> · <a href="#自行部署网页版">自行部署</a> · <a href="#效果展示">效果展示</a> · <a href="#来源与许可证">来源与许可证</a>
</p>

无限画布是一个面向图片与视频创作的 AI 工作台。可以把参考图、提示词、生成结果摆在同一张画布上，边对照边迭代。本版本保留原项目的创作能力，主要按日常使用习惯调整了界面和操作流程。

## 这个版本改了什么

- **首页与画布统一**：统一项目、资产和提示词的入口与操作样式。项目用画布中的第一张图片做封面，双击标题直接改名。
- **画布操作更顺手**：默认用移动工具，按住空格临时切换抓手。侧边栏可定位节点、添加资产或提示词，缩放和小地图集中在画布底部。
- **资产更容易浏览**：分开管理生成历史、保存和上传的素材。视频显示时长，悬停播放；图片和视频可点击放大。
- **提示词按用途整理**：首页单独展示精选。画布里悬停可预览完整提示词，添加后可直接编辑。
- **生成前就能设参数**：在创作页的 Agent 模式下，可以先选模型、画面比例和尺寸，再发送请求。

[查看完整改动说明](docs/本版改动.md)

## 核心功能

- **画布编排**：多项目、节点拖拽与连线、缩放、小地图、导入与导出。
- **AI 创作**：配置自己的模型渠道，按模型能力进行图片、视频和音频生成。生成结果可放回画布，继续作为参考。
- **对话与 Agent**：在创作页或画布中使用助手；CLI 本地版还支持通过 MCP 连接外部 Agent。
- **插件**：可扩展画布节点和工具。仓库已包含 3D 工作区等插件。

提示词功能随代码发布。第三方案例可从 [MeiGen 官方图库](https://www.meigen.ai/prompts) 查找，也可使用 [官方 MCP](https://www.meigen.ai/mcp) 搜索。第三方图库的图片与提示词不会打包在仓库中。

更多：[画布节点操作](apps/docs/content/docs/canvas/canvas-node-manual.mdx) · [快捷键](apps/docs/content/docs/canvas/canvas-shortcuts.mdx)

## 快速开始

### 纯 Web 版

需要 Node.js 22 或更新版本和 pnpm。在本项目根目录运行：

```bash
pnpm install --frozen-lockfile
pnpm dev:web
```

打开终端给出的地址，在右上角「配置」里添加自己的模型渠道。网页端的配置、画布与资产默认保存在当前浏览器，不会随代码同步或自动跨设备同步。

### 本地版与 MCP

安装依赖后，在项目根目录运行：

```bash
pnpm dev
```

从本地工作台的「MCP」页面查看连接方式。参见 [CLI 本地版](apps/cli/README.md) 和 [MCP 使用说明](apps/docs/content/docs/development/canvas-mcp.mdx)。本地服务没有登录保护，不要直接开放到公网。

### 构建桌面版

安装依赖后运行 `pnpm build:desktop`，构建后的文件在 `apps/desktop/dist/`。不提供本版安装包下载。

## 自行部署网页版

仓库包含 [Vercel 配置](vercel.json) 和 [Render 配置](render.yaml)，可用于部署纯 Web 版。部署时选择本版源码，不使用原项目的一键部署链接。

也可以从本版源码构建 Docker 镜像。在项目根目录运行：

```bash
docker compose -f docker-compose.local.yml up --build -d
```

启动后在本机打开 `http://localhost:3000`。这是你自行部署的实例，画布与素材仍默认保存在访问者的浏览器。

## 效果展示

![创作首页](assets/readme/creation-home.png)

<table>
  <tr>
    <td width="50%" valign="top"><strong>画布工作区</strong><br><img src="assets/readme/canvas.png" alt="画布工作区"></td>
    <td width="50%" valign="top"><strong>项目列表</strong><br><img src="assets/readme/projects.png" alt="项目列表"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><strong>资产管理</strong><br><img src="assets/readme/assets.png" alt="资产管理"></td>
    <td width="50%" valign="top"><strong>提示词</strong><br><img src="assets/readme/prompts.png" alt="提示词"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><strong>渠道配置</strong><br><img src="assets/readme/settings.png" alt="渠道配置"></td>
    <td width="50%" valign="top"><strong>3D 工作区</strong><br><img src="assets/readme/3d-studio.png" alt="3D 工作区"></td>
  </tr>
</table>

## 来源与许可证

本项目基于 [basketikun/infinite-canvas](https://github.com/basketikun/infinite-canvas)。感谢原作者与贡献者。本版本的改动主要集中在 UI 和交互体验。

项目沿用 [MIT License](LICENSE)。
