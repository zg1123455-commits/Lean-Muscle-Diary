// 请求封装：所有后台接口都在 /admin/api 下（开发时 Vite 代理到后端，部署时 Nginx 转发），同域、不需要跨域。
// 令牌只放 sessionStorage（关闭标签页即失效），不用 Cookie，因此不存在 CSRF。
import { message } from 'antd';
import type { ApiResult } from '../types';

const TOKEN_KEY = 'fitness-admin-token';
const BASE = '/admin/api';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

/** 业务错误：code 见后端 ErrorCode（如 2009 需要二次验证码） */
export class ApiError extends Error {
  constructor(public code: number, msg: string, public traceId?: string) {
    super(msg);
  }
}

/** 拼查询参数，跳过空值 */
export function query(params: object) {
  const q = Object.entries(params as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return q.length ? '?' + q.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&') : '';
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let json: ApiResult<T> | null = null;
  try {
    json = await res.json();
  } catch {
    /* 非 JSON 响应（如网关错误页） */
  }
  if (res.status === 401) {
    setToken(null);
    if (!location.pathname.endsWith('/login')) location.href = import.meta.env.BASE_URL + 'login';
    throw new ApiError(2001, json?.msg || '请先登录');
  }
  if (!json || json.code !== 0) {
    const e = new ApiError(json ? json.code : res.status, json?.msg || '请求失败', json?.traceId);
    // 2009（需要二次验证码）由登录页自己处理，不弹错误
    if (e.code !== 2009) message.error(e.message + (e.traceId ? `（追踪号 ${e.traceId.slice(0, 8)}）` : ''));
    throw e;
  }
  return json.data;
}

export const http = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = void>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  delete: <T = void>(path: string) => request<T>('DELETE', path)
};
