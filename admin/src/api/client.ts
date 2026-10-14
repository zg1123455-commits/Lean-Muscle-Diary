// 后台接口客户端：令牌只放 sessionStorage（关闭标签页即失效），不用 Cookie，因此不存在 CSRF。
import { message } from 'antd';

const TOKEN = 'fit-admin-token';
export const getToken = () => sessionStorage.getItem(TOKEN);
export const setToken = (t: string | null) => (t ? sessionStorage.setItem(TOKEN, t) : sessionStorage.removeItem(TOKEN));

export class ApiError extends Error {
  constructor(public code: number, msg: string, public traceId?: string) { super(msg); }
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch('/admin/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: 'Bearer ' + getToken() } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let j: any = null;
  try { j = await res.json(); } catch { /* 非 JSON 响应 */ }
  if (res.status === 401) {
    setToken(null);
    if (!location.pathname.endsWith('/login')) location.href = import.meta.env.BASE_URL + 'login';
    throw new ApiError(2001, (j && j.msg) || '请先登录');
  }
  if (!j || j.code !== 0) {
    const e = new ApiError(j ? j.code : res.status, (j && j.msg) || '请求失败', j && j.traceId);
    message.error(e.message + (e.traceId ? `（追踪号 ${e.traceId.slice(0, 8)}）` : ''));
    throw e;
  }
  return j.data as T;
}

export const get = <T = any>(p: string) => api<T>('GET', p);
export const post = <T = any>(p: string, b?: unknown) => api<T>('POST', p, b ?? {});
export const put = <T = any>(p: string, b?: unknown) => api<T>('PUT', p, b ?? {});
export const del = <T = any>(p: string) => api<T>('DELETE', p);

export interface Me { id: number; username: string; displayName: string; roles: string[]; perms: string[]; totpEnabled: boolean; mustChangePwd: boolean }
export interface Page<T> { total: number; list: T[] }
