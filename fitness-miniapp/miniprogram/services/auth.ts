// 登录、隐私授权、启动配置、个人资料、AI 调用、云端偏好快照
import { api, ApiError, publicApi, setSession, getSession, setAuthLostHandler, upload } from './request';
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
  /** 分享卡片（后台「系统参数 client.share」） */
  share?: { title?: string; imageUrl?: string };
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
// 用户主动退出后不再自动登录（由 boot.ts 根据状态设置）
let autoLogin = () => true;
export function setAutoLoginGuard(fn: () => boolean) { autoLogin = fn; }
setAuthLostHandler(() => (autoLogin() ? silentLogin() : Promise.reject(new ApiError(401, '请先登录'))));

/** 用户点登录并同意条款后调用：没有会话时走微信登录 */
export async function loginNow() { if (!getSession()) await silentLogin(); }

/** 需要登录的操作前调用：同意过且没退出时静默登录；其他情况（没登录过、主动退出过）提示先登录，不会替用户登录 */
export async function ensureLogin() {
  if (getSession()) return;
  if (!autoLogin()) throw new ApiError(401, '请先登录');
  await silentLogin();
}

export async function agreePrivacy(scope: 'basic' | 'health' = 'basic') {
  await ensureLogin();
  await api('POST', '/api/privacy/consents', { policyVersion: config.policyVersion, scope });
}
export async function revokePrivacy(scope: 'basic' | 'health' = 'basic') {
  if (!getSession()) return;
  await api('POST', '/api/privacy/consents/revoke', { scope });
}
/** 意见反馈：opLog 为用户勾选附带的本机操作日志（见 oplog.ts） */
export async function submitFeedback(content: string, contact: string, opLog: string[] | null) {
  await ensureLogin();
  let appVersion = '';
  try { const m = wx.getAccountInfoSync().miniProgram; appVersion = m.version || m.envVersion; } catch (e) { /* ignore */ }
  return api<{ id: string }>('POST', '/api/feedback', { content, contact, opLog, appVersion });
}
export async function requestDeletion() { await ensureLogin(); return api<{ scheduledAt: string }>('POST', '/api/account/deletion'); }
export async function logout() { try { await api('POST', '/api/auth/logout'); } catch (e) {} setSession(null); }

/** 公告（后台「公告管理」发布；公开接口，未登录也能看） */
export interface Notice { id: string; title: string; content: string; pinned: boolean; startAt: string }
export const listNotices = () => publicApi<Notice[]>('GET', '/api/notices');

/** 微信运动：新 code + 加密的步数数据，后端解密后返回今天和最近 30 天的步数 */
export const syncWeRun = (code: string, encryptedData: string, iv: string) => api<{ today: number; days: { date: string; step: number }[] }>('POST', '/api/werun', { code, encryptedData, iv });

export const getProfile = () => api<{ nickname: string | null; avatarUrl: string | null }>('GET', '/api/user/profile');

export async function saveProfile(p: { nickname?: string; avatarPath?: string }) {
  await ensureLogin();
  let avatarFileId: string | undefined;
  if (p.avatarPath) avatarFileId = (await upload(p.avatarPath, 'avatar')).id;
  return api('PUT', '/api/user/profile', { nickname: p.nickname, avatarFileId });
}

// AI：场景由客户端声明，系统提示词由服务端按场景拼接（后台可改），客户端传来的 system 内容不会被采用
export interface AiPart { type: 'text' | 'image'; text?: string; fileId?: string }
export interface AiMessage { role: 'user' | 'assistant' | 'system'; content: string | AiPart[] }
/** thinking：开启思考模式（更慢），超时放宽到 AI_THINK_TIMEOUT；daily 为后台当前的每日免费次数 */
export const AI_THINK_TIMEOUT = 120000;
export async function aiComplete(scene: string, messages: AiMessage[], thinking = false): Promise<{ text: string; remaining: number; daily: number }> {
  await ensureLogin();
  return api('POST', '/api/ai/complete', { scene, messages, thinking }, thinking ? AI_THINK_TIMEOUT : undefined);
}
export async function uploadImage(path: string, purpose: string) { await ensureLogin(); return upload(path, purpose); }

// 云端偏好快照（计划、目标、功能开关等；训练、饮食、身体记录走正式接口，见 sync-queue.ts）
export async function pushSnapshot(version: number, data: string) { await ensureLogin(); return api('PUT', '/api/sync/snapshot', { version, data }); }
export async function pullSnapshot() { await ensureLogin(); return api<{ version: number; data: string } | null>('GET', '/api/sync/snapshot'); }
