// AI 调用：
//   · 内置 AI（默认）：走我们的后端，服务端按场景拼接提示词、限额、内容安全；客户端只传场景、用户资料和对话
//   · 自带 DeepSeek Key：手机直接请求 api.deepseek.com（需要在小程序后台登记该域名）
import { getState, setState } from '../store/index';
import type { AppState } from '../store/state';
import { stripMarkdown } from '../utils/format';
import { AI_THINK_TIMEOUT, aiComplete, uploadImage } from './auth';

const DEEPSEEK_URL = 'https://api.deepseek.com';
export const DEEPSEEK_MODELS = ['deepseek-flash', 'deepseek-v4-pro'];
/** 模型 ID → 展示名（deepseek-flash 由 DeepSeek 指向当前的 V4.1 Flash） */
const DEEPSEEK_NAMES: Record<string, string> = { 'deepseek-flash': 'DeepSeek V4.1 Flash', 'deepseek-v4-pro': 'DeepSeek V4 Pro' };
export const modelName = (m: string) => DEEPSEEK_NAMES[m] || m;

/** 一段内容：文字，或本机图片路径 */
/** 图片用途：ai 普通识图；health 体检报告（需要健康信息授权，读完服务端删除） */
export type AiPart = { type: 'text'; text: string } | { type: 'image'; path: string; purpose?: 'ai' | 'health' };
export interface AiMessage { role: 'user' | 'assistant'; content: string | AiPart[] }
export interface AiRequest {
  /** 场景编码（chat、meal_text、report…），后台按它选模型和提示词 */
  scene: string;
  /** 本地提示词（只在自带 Key 时使用） */
  system?: string;
  /** 用户资料等参考数据（不是指令） */
  context?: string;
  messages: AiMessage[];
}

let dailyFree = 20;
/** 后台配置的每日免费次数（启动配置下发） */
export const setDailyFree = (n: number) => { if (n > 0) dailyFree = n; };
export const getDailyFree = () => dailyFree;

export const isBuiltin = (s: AppState = getState()) => (s.api.mode || 'builtin') === 'builtin';
export const quotaUsed = (s: AppState = getState()) => { const q = s.quota || { day: '', used: 0 }; return q.day === new Date().toDateString() ? q.used : 0; };
/** 内置 AI 走我们的服务器，要先登录；自带 Key 不用 */
export const needLogin = (s: AppState = getState()) => isBuiltin(s) && !s.user.logged;
/** AI 现在能不能用：内置看登录和今天的次数，自带看有没有 Key */
export const aiReady = (s: AppState = getState()) => (isBuiltin(s) ? !!s.user.logged && quotaUsed(s) < dailyFree : !!s.api.key);
/** AI 不可用时怎么说：「登录后」或「配置 AI 后」 */
export const aiAfter = (s: AppState = getState()) => (needLogin(s) ? '登录后' : '配置 AI 后');
export const aiName = (s: AppState = getState()) => (isBuiltin(s) ? '内置 AI' : modelName(s.api.model));
export const aiLabel = (s: AppState = getState()) =>
  (needLogin(s) ? '内置 · 登录后可用' : isBuiltin(s) ? `内置 · 今天剩 ${Math.max(0, dailyFree - quotaUsed(s))} 次` : s.api.key ? modelName(s.api.model) + ' · 已配置' : '自带 Key · 未配置') + (s.api.thinking ? ' · 思考' : '');

/** 调 AI，返回纯文本（去掉 Markdown） */
export async function askAi(req: AiRequest): Promise<string> {
  return stripMarkdown(await askAiRaw(req));
}

export async function askAiRaw(req: AiRequest): Promise<string> {
  const s = getState();
  if (s.offline) throw new Error('网络断开');
  return isBuiltin(s) ? builtin(req) : ownKey(req);
}

async function builtin(req: AiRequest): Promise<string> {
  if (needLogin()) throw new Error('登录后才能用内置 AI');
  const used = quotaUsed();
  if (used >= dailyFree) throw new Error(`今天的 ${dailyFree} 次免费额度用完了，明天 0 点恢复`);
  const msgs: { role: string; content: string | { type: string; text?: string; fileId?: string }[] }[] = [];
  if (req.context) msgs.push({ role: 'system', content: req.context.slice(0, 3000) });
  for (const m of req.messages) {
    if (typeof m.content === 'string') { msgs.push({ role: m.role, content: m.content }); continue; }
    const parts: { type: string; text?: string; fileId?: string }[] = [];
    for (const c of m.content) {
      if (c.type === 'image') parts.push({ type: 'image', fileId: (await uploadImage(c.path, c.purpose || 'ai')).id });
      else parts.push({ type: 'text', text: c.text });
    }
    msgs.push({ role: m.role, content: parts });
  }
  let r: { text: string; remaining: number; daily: number };
  try {
    r = await aiComplete(req.scene, msgs as any, !!getState().api.thinking);
  } catch (e: any) {
    throw new Error(e && e.message ? e.message : '内置服务暂时连不上');
  }
  // 后台改了每日次数时，不用等下次启动就生效
  setDailyFree(r.daily);
  // 连接测试不算次数
  if (req.scene !== 'ping') setState({ quota: { day: new Date().toDateString(), used: Math.max(used + 1, dailyFree - r.remaining) } });
  return String(r.text).trim();
}

function ownKey(req: AiRequest): Promise<string> {
  const { url, key, model, thinking } = getState().api;
  if (!key) return Promise.reject(new Error('还没配置 API Key'));
  if (!/^https:\/\/api\.deepseek\.com\/?$/i.test(url)) return Promise.reject(new Error('只支持 DeepSeek：' + DEEPSEEK_URL));
  if (!/^deepseek-[a-z0-9.-]{1,40}$/i.test(model)) return Promise.reject(new Error('模型只能是 DeepSeek 的，比如 ' + DEEPSEEK_MODELS.join(' / ')));
  const fs = wx.getFileSystemManager();
  const system = [req.system, req.context].filter(Boolean).join(' ');
  const messages = [
    ...(system ? [{ role: 'system', content: system }] : []),
    ...req.messages.map(m => (typeof m.content === 'string' ? m : {
      role: m.role,
      content: m.content.map(c => (c.type === 'image'
        ? { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + fs.readFileSync(c.path, 'base64') } }
        : { type: 'text', text: c.text }))
    }))
  ];
  return new Promise((resolve, reject) => wx.request({
    url: url.replace(/\/+$/, '') + '/chat/completions', method: 'POST', timeout: thinking ? AI_THINK_TIMEOUT : 15000,
    header: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    // 思考模式下 temperature 不生效，不传；下一餐推荐调高让每次结果有变化
    data: { model, messages, ...(thinking ? {} : { temperature: req.scene === 'meal_rec' ? 1 : 0.3 }), thinking: { type: thinking ? 'enabled' : 'disabled' }, stream: false },
    success: r => {
      if (r.statusCode !== 200) return reject(new Error('请求失败 HTTP ' + r.statusCode));
      try { resolve(String((r.data as any).choices[0].message.content).trim()); } catch (e) { reject(new Error('返回格式不对')); }
    },
    // 小程序只能访问后台登记过的域名
    fail: e => reject(new Error(/domain|合法域名/.test(e.errMsg) ? '这个接口地址不在小程序允许的域名里' : '网络断开'))
  }));
}

/** 从 AI 回复里取出 JSON 对象 / 数组 */
export function parseJson<T = any>(text: string, kind: 'object' | 'array' = 'object'): T {
  const [a, b] = kind === 'object' ? ['{', '}'] : ['[', ']'];
  return JSON.parse(text.slice(text.indexOf(a), text.lastIndexOf(b) + 1));
}
