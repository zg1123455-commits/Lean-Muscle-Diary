// 多个页面共用的操作：提示、积分与庆祝、喝水、记一餐、身体数据、不适标记
import { playCheer } from '../utils/device';
import { dailyTargets } from '../utils/nutrition';
import { REC_DAYS } from '../utils/constants';
import { todayIso } from '../utils/date';
import { dayCalc } from '../utils/training';
import { addMealPhoto } from '../utils/meal-photos';
import { mealClientId } from '../services/record-sync';
import { getState, setState } from './index';
import { emptySets } from './state';
import type { AppState, Celebrate, Game, Meal } from './state';

let toastTimer: number | null = null;

/** 顶部提示：标题 + 说明，2.2 秒后消失 */
export function notify(t: string, l = ''): void {
  setState({ toast: { id: Date.now(), t, l } });
  if (toastTimer != null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastTimer = null; setState({ toast: null }); }, 2200) as unknown as number;
}

/** 改积分、连续周、提醒等 */
export function setGame(patch: Partial<Game>): void {
  setState(s => ({ game: { ...s.game, ...patch } }));
}

/**
 * 加积分。big = 庆祝动画内容（练完、打卡、记餐）；label 以「纪录」开头时弹「新纪录」提示
 */
export function awardXp(xp: number, label: string, big?: Omit<Celebrate, 'id'>): void {
  setState(s => ({ game: { ...s.game, xp: s.game.xp + xp } }));
  if (big) setState({ celebrate: { gain: 0, ...big, id: Date.now() } });
  else if (/^纪录/.test(label)) notify('新纪录', label.replace(/^纪录 · /, ''));
}

export function closeCelebrate(): void {
  setState({ celebrate: null });
}

/** 喝水 ±ml；刚达标时 +5 积分 */
export function addWater(delta: number, goal: number): void {
  const v = getState().body.water || 0, n = Math.max(0, v + delta);
  setState(s => ({ body: { ...s.body, water: n } }));
  if (v < goal && n >= goal) awardXp(5, '喝水达标');
}

/** 记一餐（已有估算结果），然后放庆祝动画 */
/** 记一餐。extra：脂肪、碳水、膳食纤维；photo = 拍的照片（存进饮食相册，只在手机里） */
export function addMeal(text: string, p: number, kcal: number, by: string, slot = getState().mealSlot, extra: Pick<Meal, 'fat' | 'carb' | 'fiber'> & { photo?: string } = {}): void {
  const s = getState(), id = s.mealId, before = s.meals.reduce((a, m) => a + (m.p || 0), 0);
  const { photo, ...macros } = extra, meal: Meal = { id, slot, text, p, kcal, by, ...macros };
  setState(st => ({ meals: [...st.meals, meal], mealId: id + 1 }));
  if (photo) addMealPhoto(mealClientId(meal), s.day, meal, photo);
  mealCheer(slot, p, before + p);
}

/** 记完一餐的庆祝：蛋白质刚达标 +20，否则 +5 */
export function mealCheer(slot: string, p: number, total: number): void {
  const T = dailyTargets(getState()), hit = total >= T.p && !getState().game.prot;
  if (hit) setGame({ prot: true });
  playCheer();
  setTimeout(() => awardXp(hit ? 20 : 5, '', {
    rocket: true, title: hit ? '蛋白质达标！' : `${slot}记好了`, meal: { a: total - p, b: total, t: T.p }, num: `+${p}`, unit: 'g 蛋白质',
    sub: hit ? `今天 ${total} g，目标 ${T.p} g 完成` : `今天 ${total} / ${T.p} g · 还差 ${T.p - total} g`
  }), 0);
}

/**
 * 数字键盘确认后写入：key = 'body.weight' / 'profile.height' …；体重同时更新个人资料和今天的身体数据。
 * 身体数据记一项 +5 积分，休息日记睡眠 +10。
 */
export function setNumber(key: string, label: string, value: number | null, quiet = false): void {
  const [group, field] = key.split('.') as ['body' | 'profile', string];
  const s = getState();
  const patch: Record<string, unknown> = { [group]: { ...s[group], [field]: value } };
  if (group === 'profile' && field === 'weight' && value) patch.body = { ...s.body, weight: value };
  if (group === 'body' && field === 'weight' && value) patch.profile = { ...s.profile, weight: value };
  setState(patch as any);
  if (group === 'body' && value != null && !quiet) {
    const rest = dayCalc(s).rest;
    if (field === 'sleep' && rest) awardXp(10, '休息日恢复 · 睡眠已记录');
    else awardXp(5, `${label}已记录`);
  }
}

/** 今天状态某项第一次记录 +5 积分 */
export function markStatus(k: 'weight' | 'sleep' | 'energy' | 'body', v: boolean | number): void {
  const was = getState().qc[k] != null;
  setState(s => ({ qc: { ...s.qc, [k]: v } }));
  if (!was) awardXp(5, '已记录 · AI 会参考');
}

/** 标记 / 取消不舒服的部位；全部取消时程度归零 */
export function togglePain(k: string): void {
  const p = getState().game.pain, np = p.includes(k) ? p.filter(x => x !== k) : [...p, k];
  setGame({ pain: np, ...(np.length ? {} : { painLvl: 0 }) });
}

// ── 训练排期（引导页、训练计划页共用）

/** 改排期；如果今天要练的计划日变了，今天的训练进度清空 */
export function setSchedule(sched: AppState['sched']): void {
  const s = getState(), info = dayCalc({ sched, plan: s.plan, pick: s.pick }), patch: Partial<AppState> = { sched };
  if (info.idx !== s.dayIdx) Object.assign(patch, { dayIdx: info.idx, wSets: emptySets(), wEx: 0, wFin: false });
  setState(patch);
}

/** 每周安排里某一天练哪个训练日；idx = -1 改成休息（至少保留一天训练） */
export function setWeekday(wd: number, idx: number): boolean {
  const { days, map } = getState().sched, on = days.includes(wd);
  if (idx < 0) {
    if (!on) return true;
    if (days.length <= 1) return false;
    const m = { ...(map || {}) };
    delete m[wd];
    setSchedule({ mode: 'custom', days: days.filter(x => x !== wd), map: m });
    return true;
  }
  setSchedule({ mode: 'custom', days: on ? days : [...days, wd].sort((a, b) => a - b), map: { ...(map || {}), [wd]: idx } });
  return true;
}

/** 今天改练另一个训练日（只对今天有效，不改每周安排）；今天还没练完的组清空 */
export function pickToday(idx: number): void {
  if (idx === getState().dayIdx) return;
  setState({ pick: { day: todayIso(), idx }, dayIdx: idx, wSets: emptySets(), wEx: 0, wFin: false, wu: {}, wuSkip: {}, wRest: null });
}

/** 点选 / 取消一个训练日（至少保留一天）；按先后轮流练各个训练日 */
export function toggleTrainingDay(k: number): void {
  const d = getState().sched.days, on = d.includes(k);
  if (on && d.length <= 1) return;
  setSchedule({ mode: 'custom', days: on ? d.filter(x => x !== k) : [...d, k].sort((a, b) => a - b) });
}

/** 推荐安排：按训练日个数排（3 天是周一、三、五），依次练各个训练日 */
export const recommendedDays = (n: number): number[] => REC_DAYS[Math.min(5, Math.max(1, n))];
export function useRecommendedSchedule(): void {
  setSchedule({ mode: 'rec', days: recommendedDays(getState().plan.length) });
}
