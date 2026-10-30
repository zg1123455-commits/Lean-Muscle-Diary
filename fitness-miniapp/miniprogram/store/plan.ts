// 训练计划的修改：加 / 改 / 删 / 移动动作（训练页的「调整动作」和「我的 → 训练计划」共用），训练日的增删改和换模板。
// 改的是今天的计划日时，今天已记录的组要跟着动作一起移动，保持对应关系。
import { DAY_NAME_MAX, MAX_PLAN_DAYS, RANGES, REC_DAYS, TEMPLATES } from '../utils/constants';
import type { PlanDay, PlanExercise } from '../utils/constants';
import { dayCalc, fullMap, isRequired, requiredFirstOrder } from '../utils/training';
import { notify } from './actions';
import { getState, setState } from './index';
import { records } from './records';
import { emptySets } from './state';
import type { WorkSet } from './state';

export interface ExerciseForm {
  name: string;
  /** 次数区间在 RANGES 里的位置 */
  rg: number;
  n: number;
  /** 必练；不填时按区间（大动作必练） */
  req?: boolean;
  /** 器械（不填按动作名识别） */
  equip?: PlanExercise['equip'];
}

/** 必练排在前面；今天的计划日同时调整已记录的组和当前动作 */
export function reorderRequired(di: number): void {
  setState(s => {
    const ex = s.plan[di].ex, idx = requiredFirstOrder(ex);
    if (idx.every((k, i) => k === i)) return null;
    const plan = s.plan.map((d, i) => (i === di ? { ...d, ex: idx.map(k => ex[k]) } : d));
    if (di !== s.dayIdx) return { plan };
    return { plan, wSets: [...idx.map(k => s.wSets[k] || []), ...s.wSets.slice(ex.length)], wEx: Math.max(0, idx.indexOf(s.wEx)) };
  });
}

/**
 * 加一个动作到某天。today = 训练页里加：切到新动作开始练
 * @returns 新动作的位置
 */
export function addExercise(di: number, f: ExerciseForm, today: boolean): number {
  const [, lo, hi, big] = RANGES[f.rg], name = f.name.trim();
  const ex: PlanExercise = { name, lo, hi, n: f.n, big, req: f.req ?? big, equip: f.equip, last: [big ? 20 : 10, []] };
  const s = getState(), at = s.plan[di].ex.length;
  const patch: Record<string, unknown> = { plan: s.plan.map((d, i) => (i === di ? { ...d, ex: [...d.ex, ex] } : d)) };
  if (di === s.dayIdx) {
    const w = [...s.wSets];
    w.splice(at, 0, []);
    patch.wSets = w;
    if (today) Object.assign(patch, { wEx: at, wFin: false });
  }
  setState(patch as any);
  reorderRequired(di);
  return at;
}

/** 改动作的名称、次数区间、组数、必练 */
export function updateExercise(di: number, ei: number, f: ExerciseForm): void {
  const [, lo, hi, big] = RANGES[f.rg], name = f.name.trim();
  setState(s => ({ plan: s.plan.map((d, i) => (i !== di ? d : { ...d, ex: d.ex.map((e, k) => (k === ei ? { ...e, name, lo, hi, big, n: f.n, req: f.req ?? isRequired(e), equip: f.equip ?? e.equip } : e)) })) }));
  reorderRequired(di);
}

/** 移除动作（至少保留一个）。today = 训练页：当前动作退到上一个 */
export function removeExercise(di: number, ei: number, today: boolean): boolean {
  const s = getState();
  if (s.plan[di].ex.length <= 1) return false;
  const patch: Record<string, unknown> = { plan: s.plan.map((d, i) => (i !== di ? d : { ...d, ex: d.ex.filter((_, k) => k !== ei) })) };
  if (di === s.dayIdx) {
    patch.wSets = s.wSets.filter((_, k) => k !== ei);
    patch.wEx = today ? Math.max(0, ei - 1) : Math.max(0, Math.min(s.wEx, s.plan[di].ex.length - 2));
  }
  setState(patch as any);
  return true;
}

/**
 * 前移 / 后移。today = 训练页：必练固定在前、选练在后，不能跨类移动
 * @returns 移动后的位置（没动返回原位置）
 */
export function moveExercise(di: number, ei: number, delta: number, today: boolean): number {
  const s = getState(), ex = s.plan[di].ex, j = ei + delta;
  if (j < 0 || j >= ex.length) return ei;
  if (today && isRequired(ex[ei]) !== isRequired(ex[j])) { notify('顺序', '必练固定在前，选练在后'); return ei; }
  const swapWithNeighbor = <T>(a: T[]): T[] => { const b = [...a]; [b[ei], b[j]] = [b[j], b[ei]]; return b; };
  const patch: Record<string, unknown> = { plan: s.plan.map((d, i) => (i !== di ? d : { ...d, ex: swapWithNeighbor(d.ex) })) };
  if (di === s.dayIdx) {
    patch.wSets = swapWithNeighbor<WorkSet[]>(s.wSets);
    if (today) patch.wEx = j;
  }
  setState(patch as any);
  return j;
}

/** 换成替代动作（器械被占）：沿用位置，「上次」改成换算后的重量 */
export function swapExercise(name: string, weight: number): void {
  setState(s => ({ plan: s.plan.map((d, i) => (i !== s.dayIdx ? d : { ...d, ex: d.ex.map((e, k) => (k === s.wEx ? { ...e, name, last: [weight, []] as [number, number[]] } : e)) })) }));
}

// ── 训练日（推 / 拉 / 腿…）：增删、改名、移动、复制、换模板

/**
 * 训练日的顺序或个数变了：每周安排的对应关系按 remap（旧序号 → 新序号，-1 = 删了）换算，
 * 删掉的训练日那天改按先后轮流；今天要练的训练日换了才清空今天的进度
 */
function applyDays(plan: PlanDay[], remap: (i: number) => number): void {
  const s = getState(), old = fullMap(s.sched, s.plan.length), kept: Record<number, number> = {};
  Object.keys(old).forEach(k => { const n = remap(old[+k]); if (n >= 0) kept[+k] = n; });
  const sched = { ...s.sched, map: fullMap({ ...s.sched, map: kept }, plan.length) };
  const pi = s.pick ? remap(s.pick.idx) : -1, pick = s.pick && pi >= 0 ? { ...s.pick, idx: pi } : null;
  const idx = dayCalc({ sched, plan, pick }).idx, same = plan[idx] === s.plan[s.dayIdx];
  setState({ plan, sched, pick, dayIdx: idx, ...(same ? {} : { wSets: emptySets(), wEx: 0, wFin: false }) });
}

/** 名称去掉空白，最多 DAY_NAME_MAX 个字 */
export const cleanDayName = (v: string): string => String(v || '').replace(/\s+/g, '').slice(0, DAY_NAME_MAX);

/** 改训练日的名称和说明 */
export function renameDay(di: number, name: string, sub: string): void {
  const n = cleanDayName(name);
  if (!n) return;
  setState(s => ({ plan: s.plan.map((d, i) => (i === di ? { ...d, day: n, sub: String(sub || '').trim().slice(0, 20) } : d)) }));
}

/** 新增训练日：先放一个俯卧撑，再自己加动作 */
export function addDay(name: string): number {
  const s = getState(), n = cleanDayName(name);
  if (!n || s.plan.length >= MAX_PLAN_DAYS) return -1;
  const d: PlanDay = { day: n, sub: '', ex: records.withLast([{ day: n, sub: '', ex: [{ name: '俯卧撑', lo: 8, hi: 12, n: 3, last: [0, []] }] }])[0].ex };
  applyDays([...s.plan, d], i => i);
  return s.plan.length;
}

/** 复制一个训练日，放在它后面 */
export function copyDay(di: number): boolean {
  const s = getState(), src = s.plan[di];
  if (s.plan.length >= MAX_PLAN_DAYS) return false;
  const copy: PlanDay = { ...src, day: cleanDayName(src.day.slice(0, DAY_NAME_MAX - 1) + '2'), ex: src.ex.map(e => ({ ...e })) };
  applyDays([...s.plan.slice(0, di + 1), copy, ...s.plan.slice(di + 1)], i => (i > di ? i + 1 : i));
  return true;
}

/** 删除训练日（至少保留一个） */
export function removeDay(di: number): boolean {
  const s = getState();
  if (s.plan.length <= 1) return false;
  applyDays(s.plan.filter((_, i) => i !== di), i => (i === di ? -1 : i > di ? i - 1 : i));
  return true;
}

/** 训练日前移 / 后移 */
export function moveDay(di: number, delta: number): void {
  const s = getState(), j = di + delta;
  if (j < 0 || j >= s.plan.length) return;
  const plan = [...s.plan];
  [plan[di], plan[j]] = [plan[j], plan[di]];
  applyDays(plan, i => (i === di ? j : i === j ? di : i));
}

/** 换成模板：训练日整体替换，每周安排改成推荐安排；已有的训练记录不受影响 */
export function applyTemplate(key: string): void {
  const t = TEMPLATES.find(x => x[0] === key);
  if (!t) return;
  const plan = records.withLast(t[3]), sched = { mode: 'rec' as const, days: REC_DAYS[plan.length] };
  setState({ plan, sched, pick: null, dayIdx: dayCalc({ sched, plan }).idx, wSets: emptySets(), wEx: 0, wFin: false, wu: {}, wuSkip: {} });
}
