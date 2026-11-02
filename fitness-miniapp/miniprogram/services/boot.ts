// 小程序生命周期里的全局流程：
//   · 启动：读本机记录缓存 → 协议改版要求重新同意 → 跨天清空「今天」→ 按真实记录推算派生数据 → 周结算
//   · 同意隐私后：登录、记录同意、拉启动配置（功能开关、边界值、免费次数）、拉取全部记录
//   · 跨天检查、网络状态、休息计时提醒、云端偏好快照
import { getState, setState, subscribe } from '../store/index';
import { notify } from '../store/actions';
import { records } from '../store/records';
import { emptySets, RECORD_KEYS } from '../store/state';
import type { AppState } from '../store/state';
import { SHARE } from '../utils/constants';
import { addDays, thisMonday, todayIso } from '../utils/date';
import { catchUp, messageOf } from '../utils/streak';
import { dayCalc, setClientProps } from '../utils/training';
import { haptic, persistImage } from '../utils/device';
import * as auth from './auth';
import { DEEPSEEK_MODELS, setDailyFree } from './ai';
import { config } from './config';
import { loadCatalog } from './catalog';
import { setSession } from './request';
import { cacheRecords, loadCachedRecords, onRecordsChanged, resetBaseline, startRecordSync } from './record-sync';
import * as queue from './sync-queue';

const POLICY_KEY = 'fit-policy-ver';
const BOOT_KEY = 'fit-boot';
const BODY_KEYS = ['weight', 'bf', 'steps', 'sleep', 'cardio', 'waist', 'chest', 'arm', 'neck', 'hip'] as const;

let streakNote: [string, string] | null = null;

/** 新的一天：前一天的训练、饮食、状态清空；体重、围度、体脂沿用上一次（确认后才算今天的测量） */
function rollover(s: AppState): Partial<AppState> {
  const carry: Record<string, number | null> = {};
  (['weight', 'bf', 'waist', 'chest', 'arm'] as const).forEach(k => { carry[k] = s.body ? (s.body[k] as number | null) : null; });
  const keepFrom = addDays(todayIso(), -14);
  return {
    day: todayIso(), wSets: emptySets(), wFin: false, wEx: 0, wRest: null, wAI: '', wu: {}, wuSkip: {}, nxDec: {},
    meals: [], qc: {}, recs: null, report: null, undo: null,
    body: { water: 0, steps: null, sleep: null, cardio: null, ...carry } as AppState['body'], bodyBase: carry as AppState['bodyBase'],
    supp: { whey: false, creatine: false },
    ck: { done: false }, ckDays: (s.ckDays || []).filter(d => d >= keepFrom),
    game: { ...s.game, prot: false, pain: [], painLvl: 0 },
    pick: null, dayIdx: dayCalc({ sched: s.sched, plan: s.plan }).idx
  };
}

/** 由真实记录推出来的状态：训练历史、计划里的「上次」、新用户阶段、连续周数 */
function derived(s: AppState): Partial<AppState> {
  const n = records.workouts.length, keys = Object.keys(records.hist);
  records.schedCount = (s.sched && s.sched.days.length) || 3;
  const tracked = s.hxTracked && s.hxTracked.length ? s.hxTracked : keys;
  return {
    sess: records.sessionList(),
    plan: s.plan.map(d => ({ ...d, ex: d.ex.map(e => ({ ...e, last: records.lastOf(e) })) })),
    coldN: n < 3 ? n : null,
    hxTracked: tracked,
    hEx: tracked.includes(s.hEx) ? s.hEx : tracked[0] || s.hEx,
    game: settleWeeks(s)
  };
}

/**
 * 周结算：把上次结算后、本周之前的每一周按「训练次数 ≥ 计划次数」结算（保护卡规则见 utils/streak.ts）。
 * 只在记录已就绪时结算，避免新装还没拉到记录就把连续周数结算掉。
 */
function settleWeeks(s: AppState): AppState['game'] {
  const g = s.game;
  if (!records.ready) return g;
  let base = g;
  if (!g.settled) { const ws = records.weekStreak(); base = { ...g, weeks: Math.max(g.weeks | 0, ws.weeks), best: Math.max(g.best | 0, ws.best) }; }
  const rest = new Set(g.restWks || []);
  const r = catchUp(base, thisMonday(), mon => ({ done: records.weekCount(mon) >= records.schedCount, rest: rest.has(mon) }));
  for (let i = r.events.length - 1; i >= 0; i--) { const m = messageOf(r.events[i]); if (m) { streakNote = m; break; } }
  return { ...g, ...r.state, restWks: [...rest].filter(m => m >= addDays(thisMonday(), -56)) };
}

/** 有结算提示（用了保护卡 / 送卡 / 重新计算）时稍后弹出 */
function flushStreakNote() {
  const m = streakNote;
  if (!m) return;
  streakNote = null;
  setTimeout(() => notify(m[0], m[1]), 600);
}

/** 启动（app.onLaunch） */
export function start(): void {
  loadCachedRecords();
  const s = getState();
  const patch: Partial<AppState> = {};
  // 协议改版后要求重新同意
  let agreed = 0;
  try { agreed = Number(wx.getStorageSync(POLICY_KEY)) || 0; } catch (e) { /* 首次 */ }
  if (s.privacy && agreed < config.policyVersion) { patch.privacy = false; patch.user = { ...s.user, logged: false }; setSession(null); }
  const cur = { ...s, ...patch };
  if (cur.day !== todayIso()) Object.assign(patch, rollover(cur));
  Object.assign(patch, derived({ ...cur, ...patch }));
  // 自带 Key 只能用 DeepSeek：旧数据里的地址、模型统一纠正
  const a = s.api;
  if (!DEEPSEEK_MODELS.includes(a.model) || !/^https:\/\/api\.deepseek\.com\/?$/.test(a.url || '')) {
    patch.api = { ...a, url: 'https://api.deepseek.com', model: DEEPSEEK_MODELS.includes(a.model) ? a.model : DEEPSEEK_MODELS[0] };
  }
  setState(patch);
  restoreBoot();
  startRecordSync();
  onRecordsChanged(() => setState(st => derived(st)));
  watchNetwork();
  watchRestTimer();
  watchCloudSnapshot();
  setInterval(checkDay, 60000);
  flushStreakNote();
  // 动作库、食物库和启动配置是公开内容，没登录也能用；只有同意过的老用户才自动登录
  loadCatalog('exercise');
  loadCatalog('food');
  if (getState().privacy) afterConsent(false).catch(e => console.warn('自动登录失败，先用本机数据', e));
  else loadBoot();
}

/** 跨天检查（app.onShow 和每分钟） */
export function checkDay(): void {
  const s = getState();
  if (s.day === todayIso()) return;
  records.rebuild();
  resetBaseline();
  setState(st => { const r = rollover(st); return { ...r, ...derived({ ...st, ...r }) }; });
  flushStreakNote();
}

/** 用上次的启动配置（离线时也能按后台设置的参数运行） */
function restoreBoot() {
  try {
    const b = wx.getStorageSync(BOOT_KEY);
    if (b) applyBoot(b);
  } catch (e) { /* 没有缓存 */ }
}

function applyBoot(b: auth.Bootstrap) {
  if (b.aiDailyFree) setDailyFree(b.aiDailyFree);
  if (b.props) setClientProps(b.props);
}

// 没同意过，或在「我的」里主动退出后，不自动登录
auth.setAutoLoginGuard(() => getState().privacy && !getState().user.out);

/**
 * 登录：wx.login 拿 code → 后端换 openid、签发会话 → 标记已登录 → 同步头像昵称。
 * 登录页「同意」、「我的」页重新登录、已同意的老用户启动时都走这里。失败抛出原因。
 */
export async function signIn(): Promise<void> {
  setState(s => ({ user: { ...s.user, out: false } }));
  await auth.loginNow();
  setState(s => ({ user: { ...s.user, logged: true, out: false } }));
  syncProfile();
}

/** 退出登录：作废服务端会话；本机记录保留，之后不再自动登录 */
/** 打开登录页（用户点了需要登录的功能时）；登录页可以取消返回 */
export function goLogin(): void {
  wx.navigateTo({ url: '/pages/privacy/index' });
}

export async function signOut(): Promise<void> {
  await auth.logout();
  setState({ user: { logged: false, nick: '', avatar: null, out: true } });
}

/** 本机没有头像昵称时（换手机、重装），用云端保存的 */
async function syncProfile() {
  try {
    const p = await auth.getProfile(), u = getState().user;
    if (p.nickname && !u.nick) setState(s => ({ user: { ...s.user, nick: p.nickname as string } }));
    if (p.avatarUrl && !u.avatar) {
      wx.downloadFile({
        url: p.avatarUrl,
        success: r => { if (r.statusCode === 200) setState(s => ({ user: { ...s.user, avatar: persistImage(r.tempFilePath) } })); }
      });
    }
  } catch (e) {
    console.warn('头像昵称同步失败', e);
  }
}

/**
 * 同意隐私后（或已同意的老用户启动时）：登录 → 记录同意 → 拉启动配置 → 拉全部记录
 * @param record 是否刚刚同意（需要上报同意记录）
 * 登录失败时抛出（隐私页据此提示）；启动配置和记录拉取失败只记日志，先用本地数据
 */
export async function afterConsent(record: boolean): Promise<void> {
  if (record || !getState().user.out) await signIn();
  if (record) {
    await auth.agreePrivacy('basic');
    wx.setStorageSync(POLICY_KEY, config.policyVersion);
    setState({ privacy: true });
  }
  await loadBoot();
  if (getState().user.logged) {
    loadCatalog('exercise');
    loadCatalog('food');
    await loadRecords();
  }
}

/** 拉启动配置（公开接口，没登录也能拉）；失败只记日志，先用本地默认 */
async function loadBoot(): Promise<void> {
  try {
    const b = await auth.bootstrap();
    wx.setStorageSync(BOOT_KEY, b);
    applyBoot(b);
    // 后台远程关闭的功能：直接关掉，且用户不能在「功能开关」里再打开
    const off = Object.keys(b.features || {}).filter(k => b.features[k] === false);
    setState(st => ({ remoteFeat: b.features || {}, feat: { ...st.feat, ...Object.fromEntries(off.map(k => [k, false])) } }));
  } catch (e) {
    console.warn('启动配置获取失败，先用本地默认', e);
  }
}

/** 先把本机没发出去的发完，再以服务端记录为准刷新；没发完（未登录时攒了很多、被限流）过一分钟接着发 */
let loadRetry = 0;
export async function loadRecords(): Promise<void> {
  try {
    const r = await queue.loadAll();
    loadRetry = 0;
    records.setAll(r);
    records.ready = true;
    cacheRecords();
    const t = todayIso(), today = r.meals.filter(m => m.date === t), b = r.body.find(x => x.date === t);
    resetBaseline();
    setState(st => {
      const known = new Set(today.map(m => m.clientId));
      const local = st.meals.filter(m => !known.has(typeof m.id === 'string' ? m.id : `${wx.getStorageSync('fit-dev')}-m${m.id}`));
      const patch: Partial<AppState> = { ...derived(st), meals: [...today.map(m => ({ id: m.clientId, slot: m.slot, text: m.text, p: m.protein, kcal: m.kcal, by: m.source || '', fat: m.fat ?? null, carb: m.carb ?? null, fiber: m.fiber ?? null })), ...local] };
      if (b) {
        const body = { ...st.body };
        BODY_KEYS.forEach(k => { if (b[k] != null) (body as any)[k] = Number(b[k]); });
        if (b.water != null) body.water = b.water;
        patch.body = body;
        if (b.supp) patch.supp = { ...st.supp, ...b.supp };
        if (b.energy != null) patch.qc = { ...st.qc, energy: b.energy };
      }
      return patch;
    });
    flushStreakNote();
  } catch (e) {
    console.warn('记录拉取失败，先用本机缓存', e);
    if (queue.pending() && loadRetry++ < 30) setTimeout(loadRecords, 65000);
  }
}

/** 网络状态：断网时 AI 等功能提示「网络断开」；恢复后继续上传队列 */
function watchNetwork() {
  wx.getNetworkType({ success: r => setState({ offline: r.networkType === 'none' }) });
  wx.onNetworkStatusChange(r => {
    setState({ offline: !r.isConnected });
    if (r.isConnected) queue.flush();
  });
}

/** 组间休息到点：振动 + 提示（不在训练页时也提醒） */
function watchRestTimer() {
  setInterval(() => {
    const r = getState().wRest;
    if (!r || r.buzz || Date.now() < r.end) return;
    haptic('strong');
    setTimeout(() => haptic('strong'), 600);
    notify('休息结束', '开始下一组');
    setState({ wRest: { ...r, buzz: true } });
  }, 500);
}

/** 已登录时：偏好变化后 20 秒合并推送一次云端快照（换手机可恢复计划、目标、功能开关） */
let snapTimer: number | null = null;
function watchCloudSnapshot() {
  subscribe(s => {
    if (!s.user || !s.user.logged || s.offline) return;
    if (snapTimer != null) clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { snapTimer = null; pushCloud(); }, 20000) as unknown as number;
  });
}

// 体检指标（health）和 AI 对话（chat）按隐私指引只存手机，不进云端快照
const PREF_KEYS = (['onboarded', 'obStep', 'privacy', 'user', 'profile', 'api', 'quota', 'feat', 'plan', 'sched', 'dayIdx', 'prog', 'progAI', 'rej',
  'hxTracked', 'hEx', 'hxRg', 'bwRg', 'prRg', 'rRange', 'rFrom', 'rTo', 'game', 'chatAgreed', 'mealSlot', 'recs', 'recBy'] as (keyof AppState)[])
  .filter(k => !RECORD_KEYS.includes(k));

export async function pushCloud(): Promise<void> {
  try {
    const s = getState(), keep: Record<string, unknown> = {};
    PREF_KEYS.forEach(k => { keep[k] = s[k]; });
    keep.api = { ...s.api, key: '' };
    await auth.pushSnapshot(1, JSON.stringify(keep));
  } catch (e) {
    console.warn('云端同步失败，下次再试', e);
  }
}

/** 换手机 / 重装：本机还没完成引导时，恢复云端保存的偏好；返回是否恢复了 */
export async function pullCloud(): Promise<boolean> {
  const snap = await auth.pullSnapshot();
  if (!snap || !snap.data || getState().onboarded) return false;
  const j = JSON.parse(snap.data);
  RECORD_KEYS.forEach(k => delete j[k]);
  delete j.health; delete j.chat; delete j.chats; // 旧版本快照里可能有
  j.api = { ...j.api, key: getState().api.key };
  setState(st => ({ ...j, ...derived({ ...st, ...j }) }));
  return true;
}

/** 分享卡片：后台配置优先（标题非空、图片为 https 地址时才用），否则用内置默认 */
export function shareCard(): { title: string; path: string; imageUrl: string } {
  let s: auth.Bootstrap['share'];
  try { const b = auth.cachedBoot() || (wx.getStorageSync(BOOT_KEY) as auth.Bootstrap | ''); s = b ? b.share : undefined; } catch (e) { s = undefined; }
  const title = s && s.title && s.title.trim() ? s.title.trim().slice(0, 40) : SHARE.title;
  const imageUrl = s && s.imageUrl && /^https:\/\//.test(s.imageUrl) ? s.imageUrl : SHARE.imageUrl;
  return { title, path: SHARE.path, imageUrl };
}

/** 打开隐私政策 / 用户协议：后台配置了真实网页地址时用 web-view，否则显示内置条款 */
export function openDoc(kind: 'privacy' | 'terms'): void {
  const b = auth.cachedBoot() || (wx.getStorageSync(BOOT_KEY) as auth.Bootstrap | ''), url = b && b.docs ? b.docs[kind] : '';
  const web = /^https:\/\//.test(url || '') && !/example\.com/.test(url);
  wx.navigateTo({ url: web ? '/pages/doc/index?url=' + encodeURIComponent(url) : '/pages/doc/index?kind=' + kind });
}

/** 记录变了时重新推算（补录、删除训练后由页面调用） */
export const refreshDerived = () => setState(st => derived(st));
