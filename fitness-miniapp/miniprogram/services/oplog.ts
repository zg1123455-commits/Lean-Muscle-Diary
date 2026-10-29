// 本机操作日志：只在手机里留最近 100 条，用户在「意见反馈」里勾选后才随反馈上传，用于排查问题。
// 只记时间、打开的页面、接口路径与结果、报错信息；不记训练、饮食内容和 AI 对话（接口只记路径，不记参数和返回）。
import { twoDigits } from '../utils/date';

const KEY = 'fit-oplog', MAX = 100;
let buf: string[] | null = null;
let timer: number | null = null;

function load(): string[] {
  if (!buf) { try { buf = wx.getStorageSync(KEY) || []; } catch (e) { buf = []; } }
  return buf!;
}

function stamp(): string {
  const d = new Date();
  return `${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())} ${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}:${twoDigits(d.getSeconds())}`;
}

/** 记一条：kind 为 页面 / 接口 / 报错 */
export function oplog(kind: '页面' | '接口' | '报错', text: string): void {
  const list = load();
  list.push(`${stamp()} ${kind} ${String(text).replace(/\s+/g, ' ').slice(0, 260)}`);
  if (list.length > MAX) list.splice(0, list.length - MAX);
  // 合并写入，避免连续请求时频繁写存储
  if (timer == null) timer = setTimeout(() => { timer = null; try { wx.setStorageSync(KEY, buf); } catch (e) { /* 存不下就只留内存 */ } }, 1000) as unknown as number;
}

/** 最近的日志（旧 → 新） */
export function recentOplog(): string[] { return load().slice(); }

/** 清空（退出登录、撤回授权时） */
export function clearOplog(): void {
  buf = [];
  try { wx.removeStorageSync(KEY); } catch (e) { /* ignore */ }
}
