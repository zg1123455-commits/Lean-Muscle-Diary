// 记录同步：监听全局状态，把训练、饮食、身体数据的变化写进上传队列（sync-queue），并维护本机记录缓存。
//   · 练完一次训练 → 上传这次训练
//   · 进步页删掉训练 / 删掉某个动作 / 补录 → 删除或更新对应训练
//   · 记一餐、改估算结果、删一餐 → 上传或删除
//   · 今天的身体数据有变化 → 1.5 秒后合并上传（只传今天确认或改过的项）
// 另外负责打卡：练完自动打卡；开了休息周时把本周记下来（周结算跳过）。
import { getState, setState, subscribe } from '../store/index';
import { records } from '../store/records';
import type { BodyRecord, MealRecord, WorkoutRecord } from '../store/records';
import type { AppState, Meal } from '../store/state';
import { thisMonday, toIso } from '../utils/date';
import { clampInt } from '../utils/format';
import { currentPlan, kcalOf } from '../utils/training';
import { cachedBoot } from './auth';
import { readLocal, writeLocal } from './local-file';
import * as queue from './sync-queue';

const CACHE_KEY = 'fit-records';
const BODY_KEYS = ['weight', 'bf', 'steps', 'sleep', 'cardio', 'waist', 'chest', 'arm', 'neck', 'hip'] as const;

/** 本机标识：生成记录的客户端 ID（服务端按它去重） */
export const DEVICE_ID = (() => {
  let d = '';
  try { d = wx.getStorageSync('fit-dev'); } catch (e) { /* 首次运行 */ }
  if (!d) {
    d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { wx.setStorageSync('fit-dev', d); } catch (e) { /* 存不了也能用，只是换手机后不能去重 */ }
  }
  return d;
})();

/** 启动时先用本机缓存的记录（离线也能看到自己的历史） */
export function loadCachedRecords(): void {
  try {
    const c = readLocal<any>('fit-records', CACHE_KEY);
    if (c && c.workouts) { records.setAll(c); records.ready = true; }
  } catch (e) { /* 没有缓存 */ }
}

let cacheTimer: number | null = null;
export function cacheRecords(): void {
  if (cacheTimer != null) clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => {
    flushRecords();
  }, 500) as unknown as number;
}
/** 立即写入（小程序切到后台时调用） */
export function flushRecords(): void {
  if (cacheTimer == null) return;
  clearTimeout(cacheTimer);
  cacheTimer = null;
  writeLocal('fit-records', CACHE_KEY, { workouts: records.workouts, meals: records.meals, body: records.body, diary: records.diary });
}

export const mealClientId = (m: Meal): string => (typeof m.id === 'string' ? m.id : `${DEVICE_ID}-m${m.id}`);

/** 今天这次训练（只含做了的动作） */
function todayWorkout(s: AppState): WorkoutRecord {
  const P = currentPlan(s), K = kcalOf(s);
  return {
    clientId: `${DEVICE_ID}-${s.day}-p${s.dayIdx}`, date: s.day, dayName: P.day, planIndex: s.dayIdx,
    kcal: clampInt(K.kcal, 0, 5000), durationMin: clampInt(K.min, 0, 600),
    exercises: P.ex.map((e, i) => ({ name: e.name, lo: e.lo, hi: e.hi, big: !!e.big, sets: (s.wSets[i] || []).map(x => ({ w: x.w, r: x.r, f: x.f || '' })) })).filter(e => e.sets.length)
  };
}

/** 补录：每个动作是「重量 × 次数·次数」的文字，按计划还原成每一组 */
function workoutFromSession(s: AppState, x: AppState['sess'][number]): WorkoutRecord | null {
  const [m, d] = x.d.split(' ')[0].split('/').map(Number), now = new Date();
  let date = new Date(now.getFullYear(), m - 1, d);
  if (date.getTime() > now.getTime() + 864e5) date = new Date(now.getFullYear() - 1, m - 1, d);
  const pi = Math.max(0, s.plan.findIndex(p => p.day === x.t)), P = s.plan[pi];
  const exercises = x.ex.map(([name, v]) => {
    const e = P.ex.find(y => y.name === name) || { lo: 8, hi: 12, big: false }, mm = /^([\d.]+|自重)\s*×\s*([\d·]+)$/.exec(String(v).trim());
    if (!mm) return null;
    const w = mm[1] === '自重' ? 0 : parseFloat(mm[1]);
    return { name, lo: e.lo, hi: e.hi, big: !!e.big, sets: mm[2].split('·').filter(Boolean).map(r => ({ w, r: parseInt(r, 10), f: '' })) };
  }).filter(Boolean) as WorkoutRecord['exercises'];
  return exercises.length
    ? { clientId: `${DEVICE_ID}-s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, date: toIso(date), dayName: x.t, planIndex: pi, kcal: 0, durationMin: 0, exercises }
    : null;
}

let prev: { wFin: boolean; sess: AppState['sess']; meals: Meal[] } | null = null;
let bodyKey = '';
let bodyTimer: number | null = null;
let onChanged: (() => void) | null = null;

/** 记录变了（练完、删训练…）需要重新推算计划里的「上次」、历史列表等：由 boot 注册 */
export const onRecordsChanged = (fn: () => void) => { onChanged = fn; };

/** 清掉对比基准（重新拉取记录后，下一次变化不再按旧基准比较） */
export const resetBaseline = () => { prev = null; };

function syncRecords(s: AppState) {
  const p = prev;
  prev = { wFin: s.wFin, sess: s.sess, meals: s.meals };
  syncBody(s);
  if (!p) return;
  let changed = false;
  if (s.wFin && !p.wFin) {
    const w = todayWorkout(s);
    if (w.exercises.length) { records.upsertWorkout(w); queue.saveWorkout(w); changed = true; }
  } else if (s.sess !== p.sess) {
    const cur = new Map(s.sess.map(x => [String(x.id), x]));
    records.workouts.slice().forEach(w => {
      const x = cur.get(w.clientId);
      if (!x) { records.removeWorkout(w.clientId); queue.deleteWorkout(w.clientId); changed = true; return; }
      const keep = new Set(x.ex.map(e => e[0])), done = w.exercises.filter(e => e.sets.length);
      if (x.ex.length < done.length) {
        const nw = { ...w, exercises: done.filter(e => keep.has(e.name)) };
        if (nw.exercises.length) { records.upsertWorkout(nw); queue.saveWorkout(nw); } else { records.removeWorkout(w.clientId); queue.deleteWorkout(w.clientId); }
        changed = true;
      }
    });
    s.sess.forEach(x => {
      if (records.workoutByClientId(String(x.id))) return;
      const w = workoutFromSession(s, x);
      if (w) { records.upsertWorkout(w); queue.saveWorkout(w); changed = true; }
    });
  }
  if (s.meals !== p.meals) {
    const before = new Map(p.meals.map(m => [String(m.id), m])), now = new Set(s.meals.map(m => String(m.id)));
    p.meals.forEach(m => { if (!now.has(String(m.id))) { const cid = mealClientId(m); records.removeMeal(cid); queue.deleteMeal(cid); } });
    s.meals.forEach(m => {
      const o = before.get(String(m.id));
      if (m.p == null || (o && o.p === m.p && o.kcal === m.kcal && o.text === m.text && o.fiber === m.fiber)) return;
      const dto: MealRecord = {
        clientId: mealClientId(m), date: s.day, slot: m.slot, text: String(m.text).slice(0, 200), protein: clampInt(m.p, 0, 500), kcal: clampInt(m.kcal, 0, 10000), source: String(m.by || '').slice(0, 64),
        fat: m.fat == null ? null : clampInt(m.fat, 0, 500), carb: m.carb == null ? null : clampInt(m.carb, 0, 1000), fiber: m.fiber == null ? null : clampInt(m.fiber, 0, 200)
      };
      records.upsertMeal(dto);
      queue.saveMeal(dto);
    });
  }
  cacheRecords();
  if (changed && onChanged) onChanged();
}

/** 当天身体数据：只提交今天确认或改过的项（沿用的上次数值不算今天的测量）；越界的数值不提交 */
function syncBody(s: AppState) {
  if (!s.body) return;
  const base = s.bodyBase || {}, q = s.qc || {}, boot = cachedBoot() || (wx.getStorageSync('fit-boot') as any) || {}, lim = boot.limits || {};
  const dto: BodyRecord = {
    date: s.day, water: s.body.water || null, energy: q.energy != null ? q.energy : null, supp: s.supp || null,
    pain: (s.game.pain || []).length ? s.game.pain : null, painLevel: (s.game.pain || []).length ? s.game.painLvl || 0 : null,
    weight: null, bf: null, steps: null, sleep: null, cardio: null, waist: null, chest: null, arm: null, neck: null, hip: null
  };
  BODY_KEYS.forEach(k => {
    let v = (s.body as any)[k] as number | null | undefined;
    if (v == null || (v === (base as any)[k] && !(k === 'weight' && q.weight))) v = null;
    const r = lim['body.' + k];
    if (v != null && r && ((r.min != null && v < r.min) || (r.max != null && v > r.max))) v = null;
    (dto as any)[k] = v ?? null;
  });
  const key = JSON.stringify(dto);
  const empty = BODY_KEYS.every(k => dto[k] == null) && !dto.water && dto.energy == null && !dto.pain && !(dto.supp && Object.values(dto.supp).some(Boolean));
  if (key === bodyKey) return;
  bodyKey = key;
  if (empty && !records.body.some(b => b.date === s.day)) return;
  if (bodyTimer != null) clearTimeout(bodyTimer);
  bodyTimer = setTimeout(() => { bodyTimer = null; records.upsertBody(dto); queue.saveBody(dto); cacheRecords(); }, 1500) as unknown as number;
}

/** 练完自动打卡；开了休息周时把本周记下来 */
function trackCheckin(s: AppState) {
  const g = s.game, mon = thisMonday(), patch: Partial<AppState> = {};
  if (s.wFin && s.ck && !s.ck.done) { patch.ck = { done: true }; patch.ckDays = [...(s.ckDays || []).filter(d => d !== s.day), s.day]; }
  if (g.paused && !(g.restWks || []).includes(mon)) patch.game = { ...g, restWks: [...(g.restWks || []), mon] };
  if (Object.keys(patch).length) setState(patch);
}

/** 开始监听（app 启动时调用一次） */
export function startRecordSync(): void {
  subscribe(s => {
    syncRecords(s);
    trackCheckin(s);
  });
  prev = { wFin: getState().wFin, sess: getState().sess, meals: getState().meals };
}

