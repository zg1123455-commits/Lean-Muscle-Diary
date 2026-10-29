// 训练计划的修改：加 / 改 / 删 / 移动动作（训练页的「调整动作」和「我的 → 训练计划」共用）。
// 改的是今天的计划日时，今天已记录的组要跟着动作一起移动，保持对应关系。
import { RANGES } from '../utils/constants';
import type { PlanExercise } from '../utils/constants';
import { isRequired, requiredFirstOrder } from '../utils/training';
import { notify } from './actions';
import { getState, setState } from './index';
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
