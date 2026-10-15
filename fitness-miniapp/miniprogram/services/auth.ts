// 登录、隐私授权、启动配置、个人资料、AI 调用、云端偏好快照
import { api, publicApi, setSession, getSession, setAuthLostHandler, upload } from './request';
import { config } from './config';

export interface Bootstrap {
  policyVersion: number;
  features: Record<string, boolean>;
  limits: Record<string, { min?: number; max?: number; step?: number; maxLen?: number }>;
  aiDailyFree: number;
  props: { weightStep?: string; restPreset?: string };
  fontUrl?: string;
  docs: { privacy: string; terms: string };
  tipImages: Record<string, string>;
}

let boot: Bootstrap | null = null;
export async function bootstrap(): Promise<Bootstrap> {
  if (!boot) boot = await publicApi<Bootstrap>('GET', '/api/config/bootstrap');
  return boot;
}
export const cachedBoot = () => boot;

// 静默登录：wx.login 拿 code，后端 code2session 换 openid，签发 token 和签名密钥
let logging: Promise<void> | null = null;
export function silentLogin(): Promise<void> {
  if (!logging) {
    logging = new Promise<string>((resolve, reject) => wx.login({ success: r => (r.code ? resolve(r.code) : reject(new Error('微信登录失败'))), fail: reject }))
      .then(code => publicApi<any>('POST', '/api/auth/wx-login', { code }))
      .then(s => setSession({ token: s.token, refreshToken: s.refreshToken, signKey: s.signKey, expiresAt: Date.now() + s.expiresIn * 1000, uid: s.uid }))
      .finally(() => { logging = null; });
  }
  return logging;
}
setAuthLostHandler(silentLogin);

export async function ensureLogin() { if (!getSession()) await silentLogin(); }

export async function agreePrivacy(scope: 'basic' | 'health' = 'basic') {
  await ensureLogin();
  await api('POST', '/api/privacy/consents', { policyVersion: config.policyVersion, scope });
}
export async function revokePrivacy(scope: 'basic' | 'health' = 'basic') {
  if (!getSession()) return;
  await api('POST', '/api/privacy/consents/revoke', { scope });
}
export async function requestDeletion() { await ensureLogin(); return api<{ scheduledAt: string }>('POST', '/api/account/deletion'); }
export async function logout() { try { await api('POST', '/api/auth/logout'); } catch (e) {} setSession(null); }

export async function saveProfile(p: { nickname?: string; avatarPath?: string }) {
  await ensureLogin();
  let avatarFileId: string | undefined;
  if (p.avatarPath) avatarFileId = (await upload(p.avatarPath, 'avatar')).id;
  return api('PUT', '/api/user/profile', { nickname: p.nickname, avatarFileId });
}

// AI：场景由客户端声明，系统提示词由服务端按场景拼接（后台可改），客户端传来的 system 内容不会被采用
export interface AiPart { type: 'text' | 'image'; text?: string; fileId?: string }
export interface AiMessage { role: 'user' | 'assistant' | 'system'; content: string | AiPart[] }
export async function aiComplete(scene: string, messages: AiMessage[]): Promise<{ text: string; remaining: number }> {
  await ensureLogin();
  return api('POST', '/api/ai/complete', { scene, messages });
}
export async function uploadImage(path: string, purpose: string) { await ensureLogin(); return upload(path, purpose); }

// 云端偏好快照（计划、目标、功能开关等；训练、饮食、身体记录走正式接口，见 sync-queue.ts）
export async function pushSnapshot(version: number, data: string) { await ensureLogin(); return api('PUT', '/api/sync/snapshot', { version, data }); }
export async function pullSnapshot() { await ensureLogin(); return api<{ version: number; data: string } | null>('GET', '/api/sync/snapshot'); }
