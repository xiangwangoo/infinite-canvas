import type { CallScript } from "@infinite-canvas/shared/models";
import { createCallScriptSource } from "./template.js";

export const agnesScripts: CallScript[] = [
    {
        id: "agnes-image",
        name: "Agnes 协议生图",
        description: "生图 / 参考图：POST /v1/images/generations",
        logo: "/icons/agnes.png",
        capability: "image",
        source: createCallScriptSource("image", String.raw`const { model, prompt, images, options, utils } = params;
const supportedRatios = ["1:1", "3:4", "4:3", "16:9", "9:16", "2:3", "3:2", "21:9"];
const [width, height] = (options.ratio ?? "").split(":").map(Number);
const ratio = height > 0 ? supportedRatios.find((item) => {
    const [w, h] = item.split(":").map(Number);
    return w * height === h * width;
}) : undefined;
const tiers = ["1K", "2K", "3K", "4K"];
const size = tiers.includes(options.resolution)
    ? options.resolution
    : tiers.includes(options.size) ? options.size : ratio ? "1K" : options.size ?? "1K";
const body = {
    model,
    prompt,
    size,
    ...(ratio ? { ratio } : {}),
    ...(images.length
        ? {
              extra_body: {
                  image: await Promise.all(
                      images.map((image) =>
                          /^(?:https?:|data:)/i.test(image) ? image : utils.toDataUrl(image),
                      ),
                  ),
                  response_format: "b64_json",
              },
          }
        : { return_base64: true }),
};
const results = await Promise.all(
    Array.from({ length: options.count }, async () => {
        const result = await utils.http.post("/images/generations", body);
        const error = result?.error;
        if (error) {
            throw new Error("image request failed", { cause: { data: { error } } });
        }
        if (!Array.isArray(result?.data) || !result.data.length) {
            throw new Error("MODEL_RESULT_MISSING");
        }
        return result.data.map((item) =>
            !item.url && item.b64_json ? { b64_json: item.b64_json } : item,
        );
    }),
);
return results.flat();`),
    },
    {
        id: "agnes-text",
        name: "Agnes 协议文本",
        description: "POST /v1/chat/completions",
        logo: "/icons/agnes.png",
        capability: "text",
        source: createCallScriptSource("text", String.raw`if (params.tools) {
    return params.utils.runTextAgent("chat-completions", {
        providerOptions: {
            openai: {
                store: false,
                ...(params.reasoningEffort !== "auto" ? { reasoningEffort: params.reasoningEffort } : {}),
            },
        },
    });
}
const { model, messages, baseUrl, apiKey, utils } = params;
const root = baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
let text = "";
await utils.stream(
    {
        url: root + "/v1/chat/completions",
        headers: { Authorization: "Bearer " + apiKey },
        data: {
            model,
            messages,
            stream: true,
        },
    },
    (event) => {
        if (event.error) {
            throw new Error("text request failed");
        }
        const choice = event.choices?.[0];
        if (choice?.delta?.content) {
            text += choice.delta.content;
        }
        if (choice?.message?.content) {
            text = choice.message.content;
        }
        if (text) {
            utils.onDelta(text);
        }
    },
);
return text;`),
    },
    {
        id: "agnes-video",
        name: "Agnes 协议视频",
        description: "创建：POST /v1/videos\n查询：GET /agnesapi?video_id={id}&model_name={model}\n参考素材需公开链接。",
        logo: "/icons/agnes.png",
        capability: "video",
        source: createCallScriptSource("video", String.raw`const { model, prompt, images: sourceImages, videos: sourceVideos, audios: sourceAudios, baseUrl, apiKey, taskId, options, utils } =
    params;
if (taskId) {
    const root = baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
    const state = await utils.request({
        method: "get",
        url: root + "/agnesapi",
        headers: { Authorization: "Bearer " + apiKey },
        params: {
            video_id: taskId,
            model_name: model,
        },
    });
    if (state.status === "completed" && state.url) {
        return {
            status: "completed",
            result: { url: state.url },
        };
    }
    if (state.status === "failed" || state.status === "completed") {
        return { status: "failed", error: state.error };
    }
    if (["queued", "pending", "in_progress"].includes(state.status)) {
        return { status: "pending" };
    }
    throw new Error("video status unavailable");
}
const seconds = String(options.seconds);
const size = options.resolution.toUpperCase();
const invalid = (message) => new Error(message, { cause: { data: { message } } });
if (!/^(?:[4-9]|1[0-2])$/.test(seconds)) {
    throw invalid("Agnes 视频支持 4–12 秒，请调整视频时长。");
}
if (!["720P", "1080P", "1K", "2K"].includes(size)) {
    throw invalid("Agnes 视频不支持当前清晰度，请选择 720p 或 1080p。");
}
if (/^agnes-video-2\.5-flash$/i.test(model)) {
    if (size !== "720P") throw invalid("Agnes Video 2.5 Flash 只支持 720p。");
    if (sourceVideos.length) throw invalid("Agnes Video 2.5 Flash 不支持视频参考。");
    if (sourceImages.length > 5 || sourceAudios.length > 3) {
        throw invalid("Agnes Video 2.5 Flash 最多支持 5 张参考图、3 段参考音频。");
    }
}
const images = [];
const videos = [];
const audios = [];
for (const [sources, destination] of [[sourceImages, images], [sourceVideos, videos], [sourceAudios, audios]]) {
    for (const source of sources) {
        destination.push(await utils.toPublicUrl(source));
    }
}
const mode =
    !images.length && !videos.length && !audios.length
        ? "text"
        : videos.length || audios.length || images.length > 2 || options.mode === "reference"
          ? "reference"
          : "keyframe";
const body = {
    model,
    prompt,
    mode,
    seconds,
    size,
    aspect_ratio: options.ratio,
};
if (mode === "keyframe") {
    body.first_frame = images[0];
    if (images[1]) {
        body.last_frame = images[1];
    }
}
if (mode === "reference") {
    if (images.length) body.images = images;
    if (videos.length) body.videos = videos.map((url) => ({ url }));
    if (audios.length) body.audios = audios;
}
const created = await utils.http.post("/videos", body);
if (!created.video_id) {
    throw invalid(typeof created.error === "string" ? created.error : created.error?.message || "Agnes 未返回视频任务 ID。");
}
return { id: created.video_id };`),
    },
];
