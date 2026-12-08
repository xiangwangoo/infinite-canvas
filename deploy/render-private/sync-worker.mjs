const siteOrigin = process.env.APP_ORIGIN;
const vault = /^\/(canvas|assets|image-workbench|video-workbench|audio-workbench|works|chats|create-agent)\/(manifest\.json|files\/[a-f0-9]{64}\/[a-f0-9]{64})$/;
const noCache = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const result = (body, status = 200, headers = {}) => new Response(body, { status, headers: { ...noCache, ...headers } });

const revisionValue = (tag) => tag.replace(/^W\//, "").replace(/^"|"$/g, "");

async function configKey(hex) {
    if (!/^[a-f0-9]{64}$/.test(hex ?? "")) throw new Error("Missing encryption key");
    return crypto.subtle.importKey("raw", Uint8Array.from(hex.match(/../g), x => parseInt(x, 16)), "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function settings(request, env, owner, key) {
    const crypt = await configKey(env.CANVAS_CONFIG_ENCRYPTION_KEY);
    const extra = new TextEncoder().encode(owner);
    if (request.method === "GET") {
        const entry = await env.CANVAS_VAULT.get(key);
        if (!entry) return result(null, 404);
        const bytes = new Uint8Array(await entry.arrayBuffer());
        const json = await crypto.subtle.decrypt({name:"AES-GCM", iv:bytes.slice(0,12), additionalData:extra}, crypt, bytes.slice(12));
        return result(json, 200, { "Content-Type": "application/json", ETag: entry.httpEtag });
    }
    if (request.method !== "PUT") return result(null, 405);
    const ifMatch = request.headers.get("If-Match");
    const firstWrite = request.headers.get("If-None-Match") === "*";
    if (!ifMatch && !firstWrite) return result(null, 428);
    const json = await request.text();
    let data;
    try { data = JSON.parse(json); } catch { return result(null, 400); }
    if (data?.version !== 1 || !Array.isArray(data?.config?.channels)) return result(null, 400);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM", iv, additionalData:extra}, crypt, new TextEncoder().encode(json)));
    const blob = new Uint8Array(iv.length + ciphertext.length);
    blob.set(iv); blob.set(ciphertext, iv.length);
    const saved = await env.CANVAS_VAULT.put(key, blob, {
        onlyIf: firstWrite ? {etagDoesNotMatch:"*"} : {etagMatches:revisionValue(ifMatch)},
    });
    return saved ? result(null, 204, {ETag:saved.httpEtag}) : result(null, 409);
}

export default {
    async fetch(request, env) {
        const path = new URL(request.url).pathname;
        if (path !== "/api/private-config" && !path.startsWith("/api/private-vault") && !path.startsWith("/__agnes/")) {
            return env.ASSETS.fetch(request);
        }
        const owner = request.headers.get("oai-authenticated-user-id");
        if (!owner) return result(null, 401);
        if (request.method !== "GET" && request.headers.get("Origin") !== siteOrigin) return result(null, 403);
        const folder = "owners/" + encodeURIComponent(owner);
        try {
            if (path === "/api/private-config") return await settings(request, env, owner, folder + "/config.enc");
            if (path.startsWith("/__agnes/")) {
                const upstream = path.slice("/__agnes".length);
                if (!/^\/(v1\/(models|chat\/completions|images\/generations|videos)|agnesapi)$/.test(upstream)) return result(null,404);
                if (!["GET", "POST"].includes(request.method)) return result(null,405);
                const auth = request.headers.get("Authorization");
                if (!auth) return result(null,401);
                const headers = new Headers({Authorization:auth});
                const type = request.headers.get("Content-Type");
                if (type) headers.set("Content-Type",type);
                const reply = await fetch("https://apihub.agnes-ai.com"+upstream+new URL(request.url).search,
                    {method:request.method,headers,...(request.method==="POST"?{body:request.body,duplex:"half"}:{}),redirect:"manual"});
                if (reply.status >= 300 && reply.status < 400) return result(null,502);
                return result(reply.body,reply.status,{"Content-Type":reply.headers.get("Content-Type")??"application/json"});
            }
            const suffix = path.slice("/api/private-vault".length);
            if (!vault.test(suffix)) return result(null,404);
            const key = folder + suffix;
            if (request.method === "GET") {
                const entry = await env.CANVAS_VAULT.get(key);
                return entry ? result(entry.body,200,{"Content-Type":entry.httpMetadata?.contentType??"application/octet-stream",ETag:entry.httpEtag}) : result(null,404);
            }
            if (request.method !== "PUT") return result(null,405);
            const match = request.headers.get("If-Match");
            const initial = request.headers.get("If-None-Match") === "*";
            if (suffix.endsWith("/manifest.json") && !initial && !match) return result(null,428);
            const after = await env.CANVAS_VAULT.put(key,request.body,{
                httpMetadata:{contentType:request.headers.get("Content-Type")??"application/octet-stream"},
                ...((initial||match) && {onlyIf:initial?{etagDoesNotMatch:"*"}:{etagMatches:revisionValue(match)}}),
            });
            return after ? result(null,204,{ETag:after.httpEtag}) : result(null,409);
        } catch {
            return result(null, 502);
        }
    },
};
