import http from 'node:http';
import { isIP } from 'node:net';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { createGzip } from 'node:zlib';
import { resolve, extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import worker from './sync-worker.mjs';

const { APP_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, OWNER_UID, SESSION_ENCRYPTION_KEY, CANVAS_CONFIG_ENCRYPTION_KEY, PORT = '3000' } = process.env;
const MAX = 50 * 1024 * 1024;
const COOKIE = '__Host-canvas-session';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validKey = (x) => /^[A-Za-z0-9+/_=-]{32,128}$/.test(x || '');
const derive = (value, scope) => createHash('sha256').update(scope).update('\0').update(value).digest('hex');
const ready = !!(APP_ORIGIN && /^https:\/\/[^/]+$/.test(APP_ORIGIN) && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL || '') &&
  SUPABASE_PUBLISHABLE_KEY && uuid.test(OWNER_UID || '') && validKey(SESSION_ENCRYPTION_KEY) && validKey(CANVAS_CONFIG_ENCRYPTION_KEY));
const cacheHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };
const types = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.gif':'image/gif', '.ico':'image/x-icon', '.woff':'font/woff', '.woff2':'font/woff2', '.wasm':'application/wasm' };
const mime = file => types[extname(file)] || 'application/octet-stream';
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json', ...cacheHeaders}});
const empty = (status, headers={}) => new Response(null, {status,headers:{...cacheHeaders,...headers}});
const redirect = (path, headers={}) => empty(303,{Location:path,...headers});
const messages = { invalid:'无法登录，请检查画布账号和密码后重试。', limited:'登录尝试次数过多，请稍等几分钟再试，不用反复点击。', unavailable:'登录服务暂时连不上，请稍后再试。' };
const loginHtml = (error, status=200, retry) => new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>无限画布 · 私用版</title><style>body{font:16px system-ui;background:#151515;color:#ebebeb;display:grid;place-items:center;min-height:95vh}main{width:min(22rem,88vw)}input,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;margin:6px 0 15px;border:1px solid #666;background:#252525;color:#fff;border-radius:8px}button{background:#e9e9e9;color:#1a1a1a}p{color:#ccc}</style><main><h1>无限画布</h1><p>私用版，仅限本人登录。</p>${error?'<p role="alert">'+messages[error]+'</p>':''}<form method="post" action="/_auth/login"><label>邮箱<input name="email" type="email" autocomplete="username" maxlength="254" required></label><label>密码<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button>登录</button></form></main></html>`,{status,headers:{...cacheHeaders,...(retry?{'Retry-After':String(retry)}:{}),'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
const cookie = (value, maxAge) => `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
const encodeSession = value => {
  const iv=randomBytes(12); const c=createCipheriv('aes-256-gcm',Buffer.from(derive(SESSION_ENCRYPTION_KEY,'canvas-render-sessions'),'hex'),iv);
  c.setAAD(Buffer.from(APP_ORIGIN)); return Buffer.concat([iv,c.update(JSON.stringify(value)),c.final(),c.getAuthTag()]).toString('base64url');
};
const readSession = headers => {
  const value=headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.split('=')[1];
  if(!value || value.length>6000 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const b=Buffer.from(value,'base64url'), d=createDecipheriv('aes-256-gcm',Buffer.from(derive(SESSION_ENCRYPTION_KEY,'canvas-render-sessions'),'hex'),b.subarray(0,12));
    d.setAAD(Buffer.from(APP_ORIGIN)); d.setAuthTag(b.subarray(-16));
    const s=JSON.parse(Buffer.concat([d.update(b.subarray(12,-16)),d.final()]).toString('utf8'));
    return s.uid===OWNER_UID && s.until>Date.now() && typeof s.access==='string' && typeof s.refresh==='string' ? s : null;
  } catch { return null; }
};
const provider = (path, token, init={}) => fetch(SUPABASE_URL+path,{...init,redirect:'error',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,...(token?{Authorization:'Bearer '+token}:{}),...init.headers},signal:init.signal || AbortSignal.timeout(40000)});
const login = async (body, mode) => {
  const r=await provider('/auth/v1/token?grant_type='+mode,null,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok) {
    if (mode==='password' && (r.status===429 || r.status>=500 || r.status===401 || r.status===403)) throw Object.assign(Error('auth provider rejected request'),{status:r.status});
    return null;
  }
  const j=await r.json();
  if(j.user?.id!==OWNER_UID || !j.access_token || !j.refresh_token || !Number.isFinite(j.expires_in)) return null;
  return {uid:OWNER_UID,access:j.access_token,refresh:j.refresh_token,expiry:Date.now()+j.expires_in*1000,until:Date.now()+7*86400000};
};
const sessions = new Map();
const renew = old => {
  const k=createHash('sha256').update(old.refresh).digest('hex');
  if(!sessions.has(k)){
    const task=login({refresh_token:old.refresh},'refresh_token').catch(()=>null);
    sessions.set(k,task); setTimeout(()=>sessions.delete(k),15000).unref();
  }
  return sessions.get(k);
};
const bucket = 'canvas-render-private';
const objectPath = key => '/storage/v1/object/authenticated/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/');
const writePath = key => '/storage/v1/object/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/');
let contentRootPromise;
const bundleRoot = token => {
  if (!contentRootPromise) contentRootPromise=(async()=>{
    const dir=await fs.mkdtemp(join(tmpdir(),'canvas-render-'));
    try {
      const r=await provider(objectPath(OWNER_UID+'/build/canvas-render-private-app.tgz'),token);
      if(!r.ok || !r.body) throw Error('bundle not available');
      const archive=join(dir,'app.tgz');
      const out=new (await import('node:fs')).WriteStream(archive,{mode:0o600});
      let size=0;
      async function* bound(stream){ for await(const data of stream){ size+=data.length;if(size>35*1024*1024)throw Error('bundle too large');yield data; } }
      await pipeline(bound(Readable.fromWeb(r.body)),out);
      await new Promise((ok,fail)=>{const p=spawn('tar',['-xzf',archive,'--no-same-owner','--no-same-permissions','-C',dir],{stdio:'ignore'});p.on('error',fail);p.on('exit',code=>code===0?ok():fail(Error('bundle unpack failed')));});
      await fs.unlink(archive);
      await fs.access(join(dir,'index.html'));
      return dir;
    } catch(e){await fs.rm(dir,{recursive:true,force:true});throw e;}
  })().catch(e=>{contentRootPromise=undefined;throw e;});
  return contentRootPromise;
};
const serve = async (request, token) => {
  if (!['GET','HEAD'].includes(request.method)) return empty(405);
  const url=new URL(request.url); let path;
  try{ path=decodeURIComponent(url.pathname); }catch{return empty(400);}
  if(path==='/' || path==='/index.html') path='/index.html';
  if (!/^\/[A-Za-z0-9][A-Za-z0-9._/%-]*(?:\/[A-Za-z0-9][A-Za-z0-9._%/-]*)?$/.test(path) || path.split('/').some(p=>p==='.'||p==='..')) return empty(404);
  const root=await bundleRoot(token).catch(()=>null);
  if(!root) return new Response('私用版资源尚未就绪。',{status:503,headers:{...cacheHeaders,'Content-Type':'text/plain; charset=utf-8'}});
  const file=resolve(root,'.'+path); if(!file.startsWith(root+'/'))return empty(404);
  let st;
  try { st=await fs.lstat(file); if(!st.isFile()||!(await fs.realpath(file)).startsWith(root+'/'))return empty(404); }
  catch{return empty(404);}
  const type=mime(path);
  const gz=st.size>1024 && /^(text\/|application\/(json|wasm))/.test(type) && /\bgzip\b/.test(request.headers.get('accept-encoding')||'');
  const headers={...cacheHeaders,'Content-Type':type,...(gz?{'Content-Encoding':'gzip',Vary:'Accept-Encoding'}:{'Content-Length':String(st.size)})};
  const body=request.method==='HEAD'?null:Readable.toWeb(gz?createReadStream(file).pipe(createGzip({level:5})):createReadStream(file));
  return new Response(body,{headers});
};
const relativeKey = key => key.replace(/^owners\/[^/]+\//,'');
const bounded = async (bytes,max) => {
  if (bytes instanceof Uint8Array){ if(bytes.byteLength>max) throw Error('too large'); return Buffer.from(bytes); }
  const chunks=[];let length=0;
  for await (const chunk of bytes) { length+=chunk.byteLength; if(length>max) throw Error('too large'); chunks.push(Buffer.from(chunk)); }
  return Buffer.concat(chunks,length);
};
const tablePath = (key,revision) => '/rest/v1/canvas_render_revision?'+new URLSearchParams({owner:'eq.'+OWNER_UID,name:'eq.'+key,...(revision?{revision:'eq.'+revision}:{})});
const revisioned = key => key.endsWith('/manifest.json') || key==='config.enc';
const bracket = s=>'"'+s+'"';
const vault = token => ({
  async get(full) {
    const key=relativeKey(full);
    if(revisioned(key)){
      const r=await provider(tablePath(key,undefined)+'&select=revision,content_type,data',token);
      if(!r.ok) throw Error('manifest lookup failed');
      const [row]=await r.json(); if(!row)return null;
      const data=Buffer.from(row.data,'base64');
      return {body:data,httpEtag:bracket(row.revision),httpMetadata:{contentType:row.content_type},arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};
    }
    const r=await provider(objectPath(OWNER_UID+'/vault/'+key),token);
    if(r.status===404)return null;
    if(r.status===400){const e=await r.json().catch(()=>null); if(e?.statusCode==='404'||e?.error==='not_found'||e?.error==='Object not found')return null;throw Error('object lookup failed');}
    if(!r.ok)throw Error('object lookup failed');
    return {body:r.body,httpEtag:r.headers.get('etag')||'"immutable"',httpMetadata:{contentType:r.headers.get('content-type')||'application/octet-stream'}};
  },
  async put(full,stream,opts={}) {
    const key=relativeKey(full),contentType=opts.httpMetadata?.contentType||'application/octet-stream';
    if(revisioned(key)){
      const old=opts.onlyIf?.etagMatches, initial=opts.onlyIf?.etagDoesNotMatch==='*';
      if(!initial&&!uuid.test(old||''))return null;
      const data=(await bounded(stream,8*1024*1024)).toString('base64'), revision=randomUUID();
      const entry={owner:OWNER_UID,name:key,revision,content_type:contentType,data};
      const r=await provider(initial?'/rest/v1/canvas_render_revision':tablePath(key,old),token,{
        method:initial?'POST':'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(entry)
      });
      if(r.status===409)return null;
      if(!r.ok)throw Error('revision write failed');
      const [record]=await r.json();return record?{httpEtag:bracket(record.revision)}:null;
    }
    const data=await bounded(stream,MAX);
    const r=await provider(writePath(OWNER_UID+'/vault/'+key),token,{method:'POST',headers:{'Content-Type':contentType,'x-upsert':'false'},body:data});
    if(r.ok)return {httpEtag:'"immutable"'};
    const detail=await r.json().catch(()=>null);
    if(r.status===409 || detail?.statusCode==='409'||detail?.error==='Duplicate') return opts.onlyIf?null:{httpEtag:'"immutable"'};
    throw Error('blob write failed');
  },
});
const reqLimit = (request,n) => {
  const cl=request.headers.get('content-length');
  return !cl || (Number.isSafeInteger(Number(cl))&&Number(cl)<=n);
};
const attempts=new Map();
const allow = ip => {
  const k=ip||'unknown', now=Date.now();
  if(attempts.size>1000)for(const [p,a] of attempts){if(a.until<now)attempts.delete(p);}
  if(attempts.size>2000&&!attempts.has(k))return 60;
  const last=attempts.get(k);
  if(last?.until>now){if(last.count>=12)return Math.ceil((last.until-now)/1000);last.count++;}
  else attempts.set(k,{count:1,until:now+10*60*1000});
  return 0;
};
async function handle(request,ip) {
  const path=new URL(request.url).pathname;
  if(path==='/_health')return json({ok:true,configured:ready});
  if(!ready)return new Response('私用版尚未配置。',{status:503,headers:{...cacheHeaders,'Content-Type':'text/plain; charset=utf-8'}});
  if(!['GET','HEAD','POST','PUT'].includes(request.method))return empty(405);
  if(!['GET','HEAD'].includes(request.method)&&request.headers.get('origin')!==APP_ORIGIN)return empty(403);
  if(path==='/_auth/login'){
    if(request.method==='GET')return loginHtml();
    if(request.method!=='POST' || !reqLimit(request,4096) || !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return empty(400);
    const retry=allow(ip);
    if(retry){console.warn('canvas_login local_rate_limited');return loginHtml('limited',429,retry);}
    const p=new URLSearchParams((await bounded(request.body,4096)).toString('utf8'));
    const email=p.get('email'),password=p.get('password');
    if(!email||email.length>254||!password||password.length>256)return loginHtml('invalid',401);
    try {
      const s=await login({email,password},'password');
      if(!s){console.info('canvas_login rejected');return loginHtml('invalid',401);}
      console.info('canvas_login accepted');
      return redirect('/',{'Set-Cookie':cookie(encodeSession(s),7*86400)});
    } catch(e) {
      console.warn('canvas_login upstream_'+(e.status||'unreachable'));
      return e.status===429?loginHtml('limited',429,60):loginHtml('unavailable',503);
    }
  }
  const api=path.startsWith('/api/')||path.startsWith('/__agnes/');
  let s=readSession(request.headers),fresh;
  if(s && s.expiry<Date.now()+90000){s=await renew(s);fresh=s?cookie(encodeSession(s),7*86400):cookie('',0);}
  if(!s)return api?empty(401,fresh?{'Set-Cookie':fresh}:{}):redirect('/_auth/login',fresh?{'Set-Cookie':fresh}:{});
  if(path==='/_auth/logout'&&request.method==='POST'){
    await provider('/auth/v1/logout?scope=local',s.access,{method:'POST'}).catch(()=>{});
    return redirect('/_auth/login',{'Set-Cookie':cookie('',0)});
  }
  if(!reqLimit(request,MAX))return empty(413);
  let response;
  if(api) {
    if (!(path==='/api/private-config'||path.startsWith('/api/private-vault/')||path.startsWith('/__agnes/'))) return empty(404);
    const headers=new Headers(request.headers);
    headers.delete('oai-authenticated-user-id');
    headers.delete('cookie');
    headers.set('oai-authenticated-user-id',s.uid);
    const opts={method:request.method,headers,...(!['GET','HEAD'].includes(request.method)?{body:request.body,duplex:'half'}:{})};
    const trusted=new Request(request.url,opts);
    response=await worker.fetch(trusted,{CANVAS_CONFIG_ENCRYPTION_KEY:derive(CANVAS_CONFIG_ENCRYPTION_KEY,'canvas-render-config'),CANVAS_VAULT:vault(s.access)});
  } else response=await serve(request,s.access);
  if(fresh)response.headers.set('Set-Cookie',fresh);
  return response;
}
const server=http.createServer(async(req,res)=>{
  try{
    if(!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(400).end();return;}
    const body=!['GET','HEAD'].includes(req.method) ? Readable.toWeb(req):undefined;
    const request=new Request((APP_ORIGIN||'https://localhost')+req.url,{method:req.method,headers:req.headers,...(body?{body,duplex:'half'}:{})});
    // On Render public ingress Cloudflare sets the client address. Never take the caller-controlled left edge of XFF.
    const edgeIP=String(req.headers['cf-connecting-ip']||'').trim();
    const appendedIP=String(req.headers['x-forwarded-for']||'').split(',').at(-1)?.trim();
    const ip=isIP(edgeIP)?edgeIP:isIP(appendedIP)?appendedIP:req.socket.remoteAddress;
    const response=await handle(request,ip);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    if(response.body && req.method!=='HEAD')await pipeline(Readable.fromWeb(response.body),res);
    else res.end();
  }catch{ if(!res.headersSent)res.writeHead(502,cacheHeaders).end();else res.destroy(); }
});
server.listen(Number(PORT),'0.0.0.0');
