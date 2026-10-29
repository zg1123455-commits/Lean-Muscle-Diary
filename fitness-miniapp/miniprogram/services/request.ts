// 统一网络层（wx.request 访问自己的服务器）：HTTPS + Bearer Token + HMAC 签名（时间戳 + 随机数防重放）+ 15 秒超时 + 401 自动续期。
// 所有接口返回 { code, msg, data, traceId }，code=0 为成功。
import { config } from './config';
import { hmacSha256, sha256, utf8, hex } from './sha256';
import { oplog } from './oplog';

export class ApiError extends Error {
  code: number;
  traceId: string;
  constructor(code: number, msg: string, traceId = '') { super(msg); this.code = code; this.traceId = traceId; }
}

interface Session { token: string; refreshToken: string; signKey: string; expiresAt: number; uid: string; }
const SKEY = 'fit-session';
let session: Session | null = null;
let refreshing: Promise<void> | null = null;
let onAuthLost: (() => Promise<void>) | null = null;

export function getSession(): Session | null {
  if (!session) { try { session = wx.getStorageSync(SKEY) || null; } catch (e) { session = null; } }
  return session;
}
export function setSession(s: Session | null) {
  session = s;
  try { s ? wx.setStorageSync(SKEY, s) : wx.removeStorageSync(SKEY); } catch (e) {}
}
export function setAuthLostHandler(fn: () => Promise<void>) { onAuthLost = fn; }

const nonce = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

function signHeaders(method: string, path: string, body: string): Record<string, string> {
  const s = getSession(), h: Record<string, string> = { 'X-Trace-Id': nonce() };
  if (!s) return h;
  const ts = String(Date.now()), n = nonce();
  // 签名只用路径部分（不含 ?查询参数），和服务端 request.getRequestURI() 一致
  const payload = `${method}\n${path.split('?')[0]}\n${ts}\n${n}\n${hex(sha256(utf8(body)))}`;
  h.Authorization = 'Bearer ' + s.token;
  h['X-Ts'] = ts;
  h['X-Nonce'] = n;
  h['X-Sign'] = hex(hmacSha256(utf8(s.signKey), utf8(payload)));
  return h;
}

async function refresh(): Promise<void> {
  const s = getSession();
  if (!s) throw new ApiError(401, '未登录');
  if (!refreshing) {
    refreshing = requestOnce<any>('POST', '/api/auth/refresh', { refreshToken: s.refreshToken }, false)
      .then(ns => setSession({ token: ns.token, refreshToken: ns.refreshToken, signKey: ns.signKey, expiresAt: Date.now() + ns.expiresIn * 1000, uid: ns.uid }))
      .catch(async e => { setSession(null); if (onAuthLost) await onAuthLost(); else throw e; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

// 发请求，返回 { statusCode, data }
function transport(method: string, path: string, body: string, header: Record<string, string>, timeout = config.timeoutMs): Promise<{ statusCode: number; data: any }> {
  return new Promise((resolve, reject) => {
    wx.request({
      url: config.apiBase + path, method: method as any, data: body || undefined, header, timeout, dataType: 'json',
      success: r => resolve({ statusCode: r.statusCode, data: r.data }),
      fail: e => {
        const m = (e && e.errMsg) || '';
        console.error('请求失败', path, m);
        const why = m.replace(/^.*?:fail\s*/, '').slice(0, 40);
        reject(new ApiError(-1, /timeout/.test(m) ? '网络超时' : /network|offline|ERR_INTERNET/i.test(m) ? '网络断开' : /domain|合法域名/.test(m) ? '服务器域名没有登记' : '服务连不上（' + (why || '未知原因') + '）', ''));
      }
    });
  });
}

async function requestOnce<T>(method: string, path: string, data?: unknown, auth = true, timeout?: number): Promise<T> {
  const body = data == null ? '' : JSON.stringify(data);
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(auth ? signHeaders(method, path, body) : { 'X-Trace-Id': nonce() }) };
  const tag = `${method} ${path.split('?')[0]}`;
  const r = await transport(method, path, body, headers, timeout).catch(e => { oplog('接口', `${tag} 失败：${e.message}`); throw e; });
  let j = r.data as any;
  if (typeof j === 'string') { try { j = JSON.parse(j); } catch (e) { j = null; } }
  oplog('接口', `${tag} HTTP ${r.statusCode}${j && typeof j.code === 'number' ? ` code ${j.code}` : ''}${j && j.traceId ? ` trace ${j.traceId}` : ''}`);
  if (r.statusCode === 401) throw new ApiError(401, '登录已过期', j && j.traceId);
  if (r.statusCode >= 500 || !j) throw new ApiError(r.statusCode, '服务暂时不可用', j && j.traceId);
  if (typeof j.code !== 'number') throw new ApiError(r.statusCode, `服务端返回格式不对（HTTP ${r.statusCode}）`, '');
  if (j.code !== 0) throw new ApiError(j.code, j.msg || '请求失败', j.traceId);
  return j.data as T;
}

/** timeout：个别慢接口（AI 思考模式）单独放宽，默认 config.timeoutMs */
export async function api<T = any>(method: string, path: string, data?: unknown, timeout?: number): Promise<T> {
  const s = getSession();
  if (s && s.expiresAt - Date.now() < 60_000) await refresh();
  try {
    return await requestOnce<T>(method, path, data, true, timeout);
  } catch (e) {
    if (e instanceof ApiError && e.code === 401) { await refresh(); return requestOnce<T>(method, path, data, true, timeout); }
    throw e;
  }
}

export const publicApi = <T = any>(method: string, path: string, data?: unknown) => requestOnce<T>(method, path, data, false);

// 文件上传（multipart，字段名 file）；签名时请求体按空串计算
export async function upload(filePath: string, purpose: string): Promise<{ id: string; url: string }> {
  const s = getSession();
  if (!s) throw new ApiError(401, '未登录');
  const path = '/api/files';
  const headers = signHeaders('POST', path, '');
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: config.apiBase + path, filePath, name: 'file', formData: { purpose }, header: headers, timeout: 60000,
      success(r) {
        let j: any = null;
        try { j = JSON.parse(r.data); } catch (e) {}
        if (r.statusCode !== 200 || !j || j.code !== 0) return reject(new ApiError(j ? j.code : r.statusCode, (j && j.msg) || '上传失败'));
        resolve(j.data);
      },
      fail() { reject(new ApiError(-1, '网络断开')); }
    });
  });
}
