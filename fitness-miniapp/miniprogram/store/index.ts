// 全局状态仓库：所有页面共用一份状态。
// - getState() 读；setState(patch) 改（浅合并），改完通知所有订阅者（页面、组件），并合并写入手机存储
// - 页面在 onLoad 里 subscribe，onUnload 里取消；页面隐藏时不重算，回到前台再刷新
import { emptySets, initialState, PERSIST_KEYS } from './state';
import type { AppState } from './state';
import { FEATS } from '../utils/constants';

const STORAGE_KEY = 'fitness-state';
const LEGACY_KEY = 'fit-app-v2';

type Patch = Partial<AppState>;
type Listener = (s: AppState) => void;

let state: AppState = load();
const listeners = new Set<Listener>();
let notifyTimer: number | null = null;
let saveTimer: number | null = null;

/** 读取保存的状态，和初始值合并（新版本增加的字段用默认值） */
function load(): AppState {
  const s = initialState();
  try {
    let saved = wx.getStorageSync(STORAGE_KEY);
    // 旧版本（单页面版）存在 fit-app-v2，内容是 JSON 文本
    if (!saved) { const old = wx.getStorageSync(LEGACY_KEY); if (old) saved = JSON.parse(old); }
    if (saved && typeof saved === 'object') {
      const d = initialState();
      Object.assign(s, saved);
      // 嵌套对象逐项合并，避免旧数据缺字段
      (['game', 'sched', 'profile', 'api', 'body', 'supp', 'feat'] as const).forEach(k => { (s as any)[k] = { ...(d as any)[k], ...((saved as any)[k] || {}) }; });
      if (!Array.isArray(s.game.pain)) s.game.pain = [];
      // 旧版本只有一次对话（chat）：放进历史对话
      const old = (saved as any).chat;
      if (Array.isArray(old) && old.length && !(saved as any).chats) {
        const first = old.find((m: any) => m.role === 'user');
        s.chats = [{ id: 'c' + old[0].id, title: first ? String(first.t).slice(0, 20) : '之前的对话', at: old[old.length - 1].id, msgs: old }];
        s.chatId = s.chats[0].id;
      }
      delete (s as any).chat;
      // 精简模式（可选功能全关）的用户：新版本加的可选功能也默认关，保持精简
      const sf = (saved as any).feat;
      if (sf && Object.keys(sf).length && Object.values(sf).every(v => v === false)) FEATS.forEach(([k]) => { if (!(k in sf)) s.feat[k] = false; });
      if (!Array.isArray(s.wSets) || s.wSets.length < 12) s.wSets = emptySets();
    }
  } catch (e) {
    console.warn('读取本地状态失败，使用初始值', e);
  }
  return { ...s, offline: false, toast: null, celebrate: null, undo: null, wRest: null };
}

export function getState(): AppState {
  return state;
}

/** 修改状态：传对象或 (旧状态) => 对象；返回 null 表示不改 */
export function setState(patch: Patch | ((s: AppState) => Patch | null)): void {
  const p = typeof patch === 'function' ? patch(state) : patch;
  if (!p) return;
  state = { ...state, ...p };
  scheduleNotify();
  scheduleSave();
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** 同一轮里的多次修改合并成一次通知，避免页面反复 setData */
function scheduleNotify() {
  if (notifyTimer != null) return;
  notifyTimer = setTimeout(() => {
    notifyTimer = null;
    listeners.forEach(fn => {
      try { fn(state); } catch (e) { console.error('状态订阅出错', e); }
    });
  }, 0) as unknown as number;
}

function scheduleSave() {
  if (saveTimer != null) return;
  saveTimer = setTimeout(flushSave, 800) as unknown as number;
}

/** 立即写入手机存储（小程序切到后台时调用） */
export function flushSave(): void {
  if (saveTimer != null) { clearTimeout(saveTimer); saveTimer = null; }
  const keep: Record<string, unknown> = {};
  PERSIST_KEYS.forEach(k => { keep[k] = state[k]; });
  try { wx.setStorageSync(STORAGE_KEY, keep); } catch (e) { console.error('本地保存失败', e); }
}
