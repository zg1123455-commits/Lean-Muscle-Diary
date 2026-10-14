// 统一网络层：HTTPS + Bearer Token + HMAC 签名（时间戳 + 随机数防重放）+ 15 秒超时 + 401 自动续期。
// 所有接口返回 { code, msg, data, traceId }，code=0 为成功。
import { config } from './config';
import { hmacSha256, sha256, utf8, hex } from './sha256';

export class ApiError extends Error {
  code: number;
  traceId: string;
  constructor(code: number, msg: string, traceId = '') { super(msg); this.code = code; this.traceId = traceId; }
}

interface Session { token: string; refreshToken: string; signKey: string; expiresAt: number; uid: number; }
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
  const payload = `${method}\n${path}\n${ts}\n${n}\n${hex(sha256(utf8(body)))}`;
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
    refreshing = raw<any>('POST', '/api/auth/refresh', { refreshToken: s.refreshToken }, false)
      .then(ns => setSession({ token: ns.token, refreshToken: ns.refreshToken, signKey: ns.signKey, expiresAt: Date.now() + ns.expiresIn * 1000, uid: ns.uid }))
      .catch(async e => { setSession(null); if (onAuthLost) await onAuthLost(); else throw e; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

// 传输层：云托管走 callContainer，自建服务器走 wx.request；返回 { statusCode, data }
function transport(method: string, path: string, body: string, header: Record<string, string>): Promise<{ statusCode: number; data: any }> {
  return new Promise((resolve, reject) => {
    // 把微信返回的原因带出来（如云托管服务未部署、环境 ID 不对），方便定位
    const fail = (e: any) => {
      const m = (e && e.errMsg) || '';
      console.error('请求失败', path, m);
      const why = m.replace(/^.*?:fail\s*/, '').slice(0, 40);
      reject(new ApiError(-1, /timeout/.test(m) ? '网络超时' : /network|offline|ERR_INTERNET/i.test(m) ? '网络断开' : '服务连不上（' + (why || '未知原因') + '）', ''));
    };
    if (config.cloud) {
      wx.cloud.callContainer({
        config: { env: config.cloud.env }, path, method: method as any, data: body || undefined, timeout: config.timeoutMs,
        header: { ...header, 'X-WX-SERVICE': config.cloud.service },
        success: (r: any) => resolve({ statusCode: r.statusCode, data: r.data }), fail
      } as any);
    } else {
      wx.request({
        url: config.apiBase + path, method: method as any, data: body || undefined, header, timeout: config.timeoutMs, dataType: 'json',
        success: r => resolve({ statusCode: r.statusCode, data: r.data }), fail
      });
    }
  });
}

async function raw<T>(method: string, path: string, data?: unknown, auth = true): Promise<T> {
  const body = data == null ? '' : JSON.stringify(data);
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(auth ? signHeaders(method, path, body) : { 'X-Trace-Id': nonce() }) };
  const r = await transport(method, path, body, headers);
  let j = r.data as any;
  if (typeof j === 'string') { try { j = JSON.parse(j); } catch (e) { j = null; } }
  if (r.statusCode === 401) throw new ApiError(401, '登录已过期', j && j.traceId);
  if (r.statusCode >= 500 || !j) throw new ApiError(r.statusCode, '服务暂时不可用', j && j.traceId);
  if (typeof j.code !== 'number') throw new ApiError(r.statusCode, `服务端版本不对（HTTP ${r.statusCode}），请确认云托管已部署最新代码`, '');
  if (j.code !== 0) throw new ApiError(j.code, j.msg || '请求失败', j.traceId);
  return j.data as T;
}

export async function api<T = any>(method: string, path: string, data?: unknown): Promise<T> {
  const s = getSession();
  if (s && s.expiresAt - Date.now() < 60_000) await refresh();
  try {
    return await raw<T>(method, path, data, true);
  } catch (e) {
    if (e instanceof ApiError && e.code === 401) { await refresh(); return raw<T>(method, path, data, true); }
    throw e;
  }
}

export const publicApi = <T = any>(method: string, path: string, data?: unknown) => raw<T>(method, path, data, false);

// 文件上传。云托管：wx.cloud.uploadFile 直传到 u/{uid}/{用途}/...，再请后端登记（后端读回校验类型和大小）；
// 自建服务器：multipart 上传，签名时 body 视为空串。
export async function upload(filePath: string, purpose: string): Promise<{ id: string }> {
  const s = getSession();
  if (!s) throw new ApiError(401, '未登录');
  if (config.cloud) {
    const ext = (/\.(\w{2,5})$/.exec(filePath) || [, 'jpg'])[1].toLowerCase();
    const cloudPath = `u/${s.uid}/${purpose}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const r: any = await new Promise((resolve, reject) => wx.cloud.uploadFile({ cloudPath, filePath, config: { env: config.cloud!.env }, success: resolve, fail: () => reject(new ApiError(-1, '上传失败')) } as any));
    return api<{ id: string }>('POST', '/api/files/register', { fileId: r.fileID, purpose });
  }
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
