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
  <a href="#这个版本改了什么">版本特色</a> · <a href="#核心功能">核心功能</a> · <a href="#技术栈">技术栈</a> · <a href="#快速开始">快速开始</a> · <a href="#首次配置模型和提示词">首次配置</a> · <a href="#自行部署网页版">自行部署</a> · <a href="#效果展示">效果展示</a> · <a href="#来源与许可证">来源与许可证</a>
</p>

无限画布是一个面向图片与视频创作的 AI 工作台。可以把参考图、提示词、生成结果摆在同一张画布上，边对照边迭代。本版本保留原项目的创作能力，主要按日常使用习惯调整了界面和操作流程。

**[在线体验无限画布](https://infinite-canvas-snow.hf-pt-6840.chatgpt.site)** · 无需安装即可打开；AI 生成需配置你自己的模型渠道。

## 这个版本改了什么

- **首页与画布统一**：统一项目、资产和提示词的入口与操作样式。项目用画布中的第一张图片做封面，双击标题直接改名。
- **画布操作更顺手**：默认用移动工具，按住空格临时切换抓手。侧边栏可定位节点、添加资产或提示词，缩放和小地图集中在画布底部。
- **资产更容易浏览**：分开管理生成历史、保存和上传的素材。视频显示时长，悬停播放；图片和视频可点击放大。
- **提示词按用途整理**：首页单独展示精选。画布里悬停可预览完整提示词，添加后可直接编辑。
- **生成前就能设参数**：在创作页的 Agent 模式下，可以先选模型、画面比例和尺寸，再发送请求。

[查看完整改动说明](docs/本版改动.md)

## 核心功能

- **无限画布**：管理多个项目；在同一画布上摆放文字、图片、视频和音频节点，拖拽、缩放、编组并连接上下游。支持小地图、撤销重做和画布导入导出。
- **AI 创作**：使用自己配置的模型渠道做文生图、图生图、参考图编辑、文本问答、视频和音频生成。具体能力取决于所选模型。
- **画布助手**：围绕选中节点和上游素材对话或生图，把生成的文字和图片插回当前画布，继续编辑或作为参考。
- **MCP 画布工具**：CLI 本地版和桌面版可连接 Codex、Claude Code 等外部 Agent。右侧助手则用配置好的文本模型操作当前画布；纯 Web 版不接外部 MCP。
- **Codex App 插件**：仓库保留了连接本地画布的插件配置。可以直接使用本版的 MCP 连接方式；插件自带的安装流程仍指向原作者发布的 CLI，不等于安装这个公版分支。
- **插件系统**：在设置里从市场安装、更新和管理插件，也可上传插件包。项目包含 3D 工作区；开发自己的节点、页面或导航，可从[本仓库的插件模板](plugins/template)开始。
- **自定义模型调用**：按模型选择内置调用协议，也可以导入或编写调用脚本，把自己的接口接到生图、视频等生成流程。
- **提示词库**：支持浏览、分类、预览和添加到画布，也支持标准 JSON 自定义来源和本地缓存。公版保留功能与来源配置，不打包另外收集的第三方图库数据。
- **资产管理**：按生成历史、我的保存、我的上传管理图片和视频。支持文件夹、批量下载、视频悬停播放，以及从资产直接插入画布。

在「配置 → 提示词来源」里也能直接打开 MeiGen。第三方案例可到 [MeiGen 官方图库](https://www.meigen.ai/prompts) 浏览，或通过 [MeiGen 官方 MCP](https://www.meigen.ai/mcp) 搜索。

更多：[原项目功能手册](https://github.com/basketikun/infinite-canvas/blob/main/apps/docs/content/docs/overview/features.mdx) · [本版改动说明](docs/本版改动.md) · [画布节点操作](apps/docs/content/docs/canvas/canvas-node-manual.mdx) · [快捷键](apps/docs/content/docs/canvas/canvas-shortcuts.mdx)

## 技术栈

- **工作台前端**：Vite、React、TypeScript、React Router、Tailwind CSS、Radix UI、Zustand。
- **CLI 本地服务与桌面端**：Node.js、Express、Model Context Protocol（MCP）SDK；桌面应用使用 Electron。
- **数据存储**：网页版使用 IndexedDB（localForage），本地版保存到本机工作区。可选 WebDAV 同步和 S3 兼容对象存储（如 Cloudflare R2）；R2 不是默认依赖。
- **文档站**：Next.js、Fumadocs，与工作台前端分开。
- **构建与部署**：pnpm 工作区；纯 Web 版可用 Docker + Nginx 部署。

## 快速开始

**第一次用，选纯 Web 版。** 它在你的电脑上启动，浏览器里打开即可，不用部署服务器。要用 Codex 或 Claude Code 操作画布，再选 CLI 本地版；想打包成独立应用，再看桌面版。

先安装 [Node.js](https://nodejs.org/)（22 或更高版本）和 [Git](https://git-scm.com/)。然后打开终端（Windows 用 PowerShell，macOS 用「终端」），一行一行运行：

```bash
npm install -g pnpm@12.6.0
```

已经装好所需版本的 pnpm，可以跳过这一步。

### 本地开发（纯 Web 版）

复制下面这组命令，下载公版源码、安装依赖并启动：

```bash
git clone https://github.com/xiangwangoo/infinite-canvas.git
cd infinite-canvas
pnpm install --frozen-lockfile
pnpm dev:web
```

看到终端里的本地地址后，用浏览器打开它（默认是 `http://localhost:3000`）。保持终端开着，关掉服务后这个地址就不能访问。打开后可以先建画布；要使用 AI 生成，再到右上角「配置」填入你自己的模型渠道、服务地址和 API Key。网页端的配置、项目和资产默认保存在当前浏览器。

如果系统提示找不到 `node`、`git` 或 `pnpm`，确认对应工具已安装，再关掉终端重新打开。如果默认端口被占用，以终端实际输出的地址为准。

### CLI 本地版与 MCP

完成上面的下载和依赖安装后，停止 Web 服务（Ctrl+C），在同一目录运行 `pnpm dev`。打开 `http://127.0.0.1:17371`（也可运行 `pnpm dev --open` 自动打开浏览器）。本公版从源码启动，没有单独发布 npm 包；用原作者的 `npx` 命令启动的是原版。

本地版默认把数据保存在 `~/.infinite-canvas/workspace`，和纯 Web 版分开。如需指定其他目录或端口：

```bash
pnpm dev --data-dir ./canvas-workspace --port 17372
```

从本地工作台的「MCP」页面复制连接配置。按 Ctrl+C 停止。这个服务没有登录保护，只在本机使用；需要远程访问时部署下面的纯 Web 版，不要把 CLI 端口直接开放到公网。[MCP 使用说明](apps/docs/content/docs/development/canvas-mcp.mdx)

### 桌面版

安装依赖后，运行 `pnpm dev:desktop` 可启动开发版，运行 `pnpm build:desktop` 可为当前平台打包，产物在 `apps/desktop/dist/`。本版尚未发布安装包。

## 首次配置模型和提示词

源码启动和 Docker 启动都不需要复制 `.env`，也没有需要修改的默认登录账号或密码。第一次打开页面就能建画布；使用 AI 生成时，再添加自己的模型渠道。

1. 打开右上角「配置」→「渠道」，点击「＋」新增渠道。
2. 填写渠道名称、服务地址（Base URL）和该渠道的 API Key。使用 New API 时，也在这里手动填写它提供的地址和密钥；不要把密钥拼进网址。
3. 点击「拉取模型列表」，选择可用模型，再回到创作页面试一次。若渠道不支持模型列表，可在配置里手动添加模型。

浏览模板用侧栏「提示词」；要添加自己的提示词数据，在「配置」→「提示词来源」里添加支持的 JSON 来源。本版不使用另一个分支的 `/admin/prompts` 后台或 New API 一键跳转配置。

## 自行部署网页版

以下方式都只部署 Web 前端，不包含本地 CLI 服务或外部 MCP。部署不等于跨设备同步：换浏览器时，默认仍需重新配置模型渠道。

### 在自己电脑上用 Docker 运行

如果你已经装了 Docker 和 Compose，可以走这条路线，不需要在宿主机另外装 Node.js 或 pnpm。首次运行时：

```bash
git clone https://github.com/xiangwangoo/infinite-canvas.git
cd infinite-canvas
docker compose -f docker-compose.local.yml up --build -d
```

已下载仓库的话，进入项目目录后直接运行最后一行。这里指定本仓库的 Compose 文件，从本版源码构建，而不是直接拉原项目的镜像。启动后访问 `http://localhost:3000`，按上面的方式添加自己的模型渠道。停止时运行 `docker compose -f docker-compose.local.yml down`。

### 部署到托管平台

| 方式 | 如何部署 |
| --- | --- |
| Vercel | 导入本公版仓库，以仓库根目录为项目目录，使用随仓库提供的 [vercel.json](vercel.json)。构建成功后访问平台分配的域名。 |
| Render | 新建 Blueprint 并选择本公版仓库，读取根目录的 [render.yaml](render.yaml)。部署成功后访问平台分配的域名；更新代码后可在面板手动部署。 |
| 其他静态托管 | 运行 `pnpm build:web`，上传 `apps/web/dist/` 的内容。 |

也可以使用上方的公开体验站。Docker、Vercel 和 Render 是自行部署选项，不表示这些环境已完成实机验收。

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
