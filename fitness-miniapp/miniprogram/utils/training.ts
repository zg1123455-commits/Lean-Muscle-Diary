// 训练规则：今天练哪天、每个动作的目标重量和次数、加重方案、下次目标、热身组、组间休息、消耗估算、替代动作。
// 全部是「状态 → 结果」的纯函数，页面和测试都直接调用。
import { FEELS, PAIN, RANGES, SWAP, WD } from './constants';
import type { PlanDay, PlanExercise } from './constants';
import { oneDecimal } from './format';
import { bigJump, equipOf, EQUIPS, nextWeight, prevWeight, snapWeight, stepFor } from './equipment';
import { todayIso, todayWeekday } from './date';
import type { AppState, WorkSet } from '../store/state';

/** 后台下发的默认参数（启动配置 client.props） */
const props = { weightStep: '2.5', restPreset: '大动作 3 分 / 小动作 90 秒' };
export const setClientProps = (p: Partial<typeof props> | null | undefined) => { if (p) Object.assign(props, p); };

/** 星期 wd（周一为 0）练第几个训练日：-1 = 休息。每周安排里指定了就按指定，没指定的按训练日先后轮流 */
export function planIndexOn(sched: AppState['sched'], planLen: number, wd: number): number {
  const d = [...sched.days].sort((a, b) => a - b), pos = d.indexOf(wd);
  if (pos < 0) return -1;
  const m = sched.map ? sched.map[wd] : undefined;
  return m != null && m >= 0 && m < planLen ? m : pos % planLen;
}

/** 每周安排补全成「每个训练日都明确对应一个训练日」（旧数据按原来的轮流规则换算，看到的安排不变） */
export function fullMap(sched: AppState['sched'], planLen: number): Record<number, number> {
  const map: Record<number, number> = {};
  sched.days.forEach(wd => { map[wd] = planIndexOn(sched, planLen, wd); });
  return map;
}

/**
 * 今天练哪一天：rest = 今天休息（idx 是下次要练的），next = 下次训练是周几。
 * 今天在训练页手动改练过（pick）时以改练为准，休息日改练也算训练日
 */
export function dayCalc(s: Pick<AppState, 'sched' | 'plan'> & { pick?: AppState['pick'] }): { rest: boolean; idx: number; next?: number; d: number[] } {
  const d = [...s.sched.days].sort((a, b) => a - b), wd = todayWeekday(), len = s.plan.length;
  if (s.pick && s.pick.day === todayIso() && s.pick.idx < len) return { rest: false, idx: s.pick.idx, d };
  const idx = planIndexOn(s.sched, len, wd);
  if (idx >= 0) return { rest: false, idx, d };
  const nx = d.find(x => x > wd) ?? d[0];
  return { rest: true, idx: Math.max(0, planIndexOn(s.sched, len, nx)), next: nx, d };
}

/** 今天的计划日 */
export const currentPlan = (s: AppState): PlanDay => s.plan[s.dayIdx] || s.plan[0];

/** 发给 AI 的体检摘要：异常指标 + 用户采纳的调整，没上传时为空 */
export const healthNote = (s: AppState): string => {
  const h = s.health;
  if (!h) return '';
  const bad = (h.items || []).filter(x => x[2] && x[2] !== '正常').map(x => x[0] + x[2]);
  const ok = (h.tips || []).filter((_, i) => h.adj[i] === 'ok').map(x => x[0]);
  return (bad.length ? '；体检：' + bad.join('、') : '') + (ok.length ? '；按体检要求：' + ok.join('；') : '');
};

/** 必练：没设置时大动作默认必练 */
export const isRequired = (e: PlanExercise): boolean => e.req ?? !!e.big;

/** 估算 1RM（Epley） */
export const e1rm = (w: number, r: number): number => w * (1 + r / 30);

/** 组间休息秒数（0 = 不计时） */
export function restSec(e: PlanExercise): number {
  const p = props.restPreset;
  if (p === '不计时') return 0;
  const short = p.indexOf('2 分') >= 0;
  return e.big ? (short ? 120 : 180) : (short ? 60 : 90);
}

/** 标记了不适时，这个动作今天暂停：返回部位，否则 null。剧痛时全部暂停 */
export function painOf(s: AppState, name: string): string | null {
  const p = s.game.pain;
  if (p.length && s.game.painLvl === 2) return p[0];
  const hit = PAIN.find(([k, l]) => p.includes(k) && l.includes(name));
  return hit ? hit[0] : null;
}

/** 加重方案的一个选项：k = 编码，l = 文案，w/r/n = 这次的重量、次数、组数 */
export interface ProgOption { k: string; l: string; sub: string; w: number; r: number; n?: number }
export interface ProgPlan { opts: ProgOption[]; rec: string; why: string; by: string }

/**
 * 按上次表现和今天状态给出加重方案。加重只按器械真实存在的档位（见 utils/equipment.ts）：
 * 杠铃两边各加 1.25 kg（+2.5），哑铃换下一对（10 kg 以上 +2.5 / 只），器械插下一格（+5）。
 * 一档跳得大（超过 8%）时用双进阶：同重量先把次数做到上限 +2，再换重量。
 */
export function progOptions(s: AppState, e: PlanExercise, aiName: string): ProgPlan {
  const [w, r] = e.last, B = s.body, q = s.qc || {}, minR = Math.min(...r), full = r.every(x => x >= e.hi);
  const tired = q.energy === 0 || (B.sleep != null && B.sleep < 6) || s.game.pain.length > 0;
  const eq = equipOf(e), E = EQUIPS[eq], st = stepFor(e, w), up = nextWeight(e, w), jump = bigJump(e, w), top = e.hi + 2;
  const weightLabel = (x: number) => (x ? `${oneDecimal(x)} kg` : '自重');
  const each = eq === 'dumbbell' ? '每只 ' : '';
  const O: ProgOption[] = [];
  const addOption = (k: string, l: string, sub: string, w2: number, r2: number, n2?: number) => O.push({ k, l, sub, w: Math.max(0, Math.round(w2 * 100) / 100), r: r2, n: n2 });
  let rec: string, why: string;
  if (full && w) {
    const reachedTop = r.every(x => x >= top);
    if (tired) addOption('hold', `保持 ${weightLabel(w)} × ${e.hi}`, '今天状态一般，先巩固', w, e.hi);
    if (jump && !reachedTop) addOption('rep', `重量不变，每组冲 ${Math.min(top, minR + 1)} 下`, `做到 ${top} 下再换 ${each}${weightLabel(up)}`, w, Math.min(top, minR + 1));
    addOption('up', `${E.how} → ${each}${weightLabel(up)} × ${e.lo}`, `+${oneDecimal(st)} kg${jump ? `，幅度 ${Math.round(st / w * 100)}%` : ''}`, up, e.lo);
    addOption('set', `重量不变，加 1 组 → ${e.n + 1} 组`, '一个周期内最多用 1–2 次', w, e.hi, e.n + 1);
    rec = tired ? 'hold' : jump && !reachedTop ? 'rep' : 'up';
    why = `${tired ? '睡得少或状态一般，今天先保持。' : ''}上次 ${r.length} 组都做满 ${e.hi} 下。${E.l}最小只能加 ${oneDecimal(st)} kg（${E.how}）`
      + (jump && !reachedTop ? `，对 ${each}${weightLabel(w)} 来说跳得大，先同重量把每组做到 ${top} 下，再换 ${weightLabel(up)}、回到 ${e.lo} 下。` : `，加重后回到 ${e.lo} 下是正常的，之后再一下一下涨回 ${e.hi}。`);
  } else if (full) {
    addOption('rep', `每组 +1 下 → 自重 × ${e.hi + 1}`, '自重动作先加次数', 0, e.hi + 1);
    addOption('set', `加 1 组 → ${e.n + 1} 组`, '一个周期内最多用 1–2 次', 0, e.hi, e.n + 1);
    addOption('load', `负重 2.5 kg × ${e.lo}`, '腰挂杠铃片或夹一只哑铃', 2.5, e.lo);
    rec = 'rep';
    why = `上次 ${r.length} 组都做满 ${e.hi} 下。自重动作先加次数，稳定超过 ${e.hi + 2} 下再考虑负重。`;
  } else {
    const nr = Math.min(e.hi, minR + 1), down = prevWeight(e, w);
    addOption('rep', `重量不变，每组争取 ${nr} 下`, `上次最少 ${minR} 下`, w, nr);
    addOption('same', `按上次练 · ${weightLabel(w)} × ${minR}`, '不调整', w, minR);
    if (w && down < w) addOption('down', `减到 ${each}${weightLabel(down)}，把 ${e.hi} 下做满`, '同重量卡住两次时再用', down, e.hi);
    rec = 'rep';
    why = `上次 ${r.join(' / ')} 下，还没全部做满 ${e.hi} 下。重量先不动，每组多做 1 下，做满再加重。`;
  }
  const ai = (s.progAI || {})[e.name], opts = O.slice(0, 4);
  if (ai && opts.some(o => o.k === ai.rec)) { rec = ai.rec; why = ai.why; }
  return { opts, rec, why, by: ai ? `AI 判断 · ${aiName}` : 'AI 建议 · 按你的记录' };
}

/** 今天这个动作的目标：重量、次数、（加组时的）组数、理由 */
export interface Target { w: number; r: number; n?: number; why: string; first?: boolean; P?: ProgPlan; k?: string }

export function targetOf(s: AppState, e: PlanExercise, aiName: string): Target {
  const [w, r] = e.last, adj = s.game.adj;
  if (s.coldN === 0) return { w: w || 0, r: e.hi, why: `第一次练，还没有你的记录。先用能标准做 ${e.hi} 下的轻重量试，做完自动记为起点，下次再按你的表现调整。`, first: true };
  if ((s.rej || {})[e.name] && r.length) return { w, r: Math.min(...r), why: `按上次的 ${w ? oneDecimal(w) + ' kg' : '自重'} × ${Math.min(...r)} 练，不自动加重。想加时点「恢复建议」` };
  if (adj < 1 && w) return { w: snapWeight(e, w * adj), r: e.lo, why: `${s.game.adjWhy}：上次 ${oneDecimal(w)} kg，这次用 ${Math.round(adj * 100)}%，动作做标准就好` };
  if (!r.length) return { w, r: e.lo, why: '新加的动作，先用这个重量试，做完自动记为基准' };
  const P = progOptions(s, e, aiName), k = (s.prog || {})[e.name] ?? P.rec, o = P.opts.find(x => x.k === k) || P.opts[0];
  return { w: o.w, r: o.r, n: o.n, why: P.why, P, k: o.k };
}

/** 今天这个动作做几组（加组方案时比计划多 1 组） */
export const setsOf = (s: AppState, e: PlanExercise, aiName: string): number => targetOf(s, e, aiName).n || e.n;

/** 当前动作的输入状态：重量、次数默认沿用上一组，没有时用今天的目标 */
export function currentInput(s: AppState, wW: number | null, wR: number | null, aiName: string) {
  const e = currentPlan(s).ex[s.wEx], sets = s.wSets[s.wEx] || [], l = sets[sets.length - 1], t = targetOf(s, e, aiName);
  return { e, t, sets, w: wW ?? (l ? l.w : t.w), r: wR ?? (l ? l.r : t.r) };
}

/** 练完后「下次」的目标文案（重量只按器械真实档位，跳得大时先加次数，见 progOptions） */
export function nextTarget(e: PlanExercise, sets: WorkSet[]): string {
  if (!sets.length) return '今天没做，下次照旧';
  const w = Math.max(...sets.map(x => x.w)), top = sets.filter(x => x.w === w), fs = top.map(x => x.f);
  const eq = equipOf(e), each = eq === 'dumbbell' ? '每只 ' : '', up = nextWeight(e, w), minR = Math.min(...top.map(x => x.r));
  if (top.length >= e.n && top.every(x => x.r >= e.hi)) {
    if (fs.includes('力竭')) return `下次 ${w ? oneDecimal(w) + ' kg' : '自重'} 不加，有组做到力竭，先把 ${e.hi} 下做稳`;
    if (!w) return `下次自重每组 ${e.hi + 1} 下`;
    if (bigJump(e, w) && minR < e.hi + 2) return `下次 ${each}${oneDecimal(w)} kg 每组冲 ${Math.min(e.hi + 2, minR + 1)} 下，做到 ${e.hi + 2} 下再换 ${oneDecimal(up)} kg（${EQUIPS[eq].l}最小一档就是 +${oneDecimal(up - w)} kg）`;
    if (fs.length && fs.every(f => f === '轻松') && !bigJump(e, up)) return `下次 ${each}${oneDecimal(nextWeight(e, up))} kg × ${e.lo}（每组都轻松，多加一档）`;
    return `下次 ${each}${oneDecimal(up)} kg × ${e.lo}（${EQUIPS[eq].how}）`;
  }
  if (fs.filter(f => f === '力竭').length >= 2) return `下次 ${w ? oneDecimal(w) + ' kg' : '自重'}，多组力竭，下次还做不到就降到 ${oneDecimal(prevWeight(e, w))} kg`;
  return `下次 ${w ? oneDecimal(w) + ' kg' : '自重'}，每组争取 ${Math.min(e.hi, Math.min(...top.map(x => x.r)) + 1)} 下`;
}

/** 热身组：[重量, 次数, 标签（空杆）]。大动作逐级加到目标的 85%，小动作一组 50% × 10 */
export function warmupSets(e: PlanExercise, targetW: number): [number, number, string?][] {
  const list: [number, number, string?][] = [];
  if (targetW <= 0) return list;
  const steps: [number, number, string?][] = e.big
    ? [...(targetW >= 40 && equipOf(e) === 'barbell' ? [[20, 10, '空杆'] as [number, number, string]] : []), [snapWeight(e, targetW * 0.5), 5], [snapWeight(e, targetW * 0.7), 3], [snapWeight(e, targetW * 0.85), 1]]
    : [[snapWeight(e, targetW * 0.5), 10]];
  steps.forEach(x => { if (x[0] > 0 && x[0] < targetW && (!list.length || x[0] > list[list.length - 1][0])) list.push(x); });
  return list;
}

/** 训练消耗估算：MET 5 × 体重 × 时长（每组 45 秒 + 组间休息 + 5 分钟热身） */
export function kcalOf(s: AppState) {
  const ex = currentPlan(s).ex, bw = s.body.weight || s.profile.weight || 65;
  let sec = 300, n = 0;
  ex.forEach((e, i) => (s.wSets[i] || []).forEach(() => { n++; sec += 45 + (restSec(e) || 90); }));
  const min = Math.round(sec / 60);
  return { kcal: Math.round(5 * bw * min / 60 / 5) * 5, min, n, bw };
}

/** 没有 AI 时的替代动作（按动作名匹配部位） */
export function localAlternatives(name: string): [string, number, string?][] {
  const K: [RegExp, [string, number, string?][]][] = [
    [/卧推|推胸|飞鸟|夹胸/, [['哑铃卧推', 0.4, '每只手'], ['器械推胸', 1], ['俯卧撑', 0]]], [/肩推|推举/, [['哑铃肩推', 0.4, '每只手'], ['器械肩推', 1]]],
    [/侧平举/, [['哑铃侧平举', 1, '每只手'], ['绳索侧平举', 0.8]]], [/蹲|腿举|弓步/, [['腿举', 2], ['高脚杯深蹲', 0.4], ['保加利亚分腿蹲', 0.3, '每只手']]],
    [/拉|划船|下拉|引体/, [['坐姿划船', 1], ['高位下拉', 0], ['单臂哑铃划船', 0.4, '每只手']]], [/弯举|二头/, [['锤式弯举', 1], ['绳索弯举', 1.5]]],
    [/三头|臂屈伸|下压/, [['绳索下压', 1], ['窄距俯卧撑', 0]]], [/臀|髋/, [['杠铃臀推', 1.2], ['器械臀推', 1]]], [/腹|核心/, [['悬垂举腿', 0], ['平板支撑', 0, '每组 40 秒']]]
  ];
  const hit = K.find(([re]) => re.test(name));
  return hit ? hit[1] : [['同部位器械版本', 1], ['同部位哑铃版本', 0.4, '每只手']];
}

/** 替代动作（本地规则）：名称、换算后的重量、次数、备注 */
export function swapAlternatives(e: PlanExercise, bodyWeight: number) {
  const lr = e.last[1];
  return (SWAP[e.name] || localAlternatives(e.name)).map(([n, ratio, nt]) => {
    const w = ratio ? snapWeight({ name: n }, (e.last[0] || 0) * ratio) : (n === '高位下拉' ? snapWeight({ name: n }, bodyWeight * 0.7) : 0);
    return { n, w, r: lr.length ? Math.min(...lr) : e.lo, nt: nt || '', why: '' };
  });
}

/** 排期表：每个训练日是周几、练什么 */
export function scheduleRows(s: AppState) {
  return [...s.sched.days].sort((a, b) => a - b).map(wd => {
    const di = planIndexOn(s.sched, s.plan.length, wd), p = s.plan[di];
    return { wd, di, day: `${WD[wd]} · ${p.day}`, sub: p.sub, ex: p.ex.map(e => `${e.name} ${e.lo}–${e.hi}×${e.n}`).join('　'), exShort: p.ex.map(e => e.name).join('、') };
  });
}

/** 必练排在前面（同类保持原顺序），返回新顺序的下标 */
export function requiredFirstOrder(ex: PlanExercise[]): number[] {
  return ex.map((_, k) => k).sort((a, b) => (Number(isRequired(ex[b])) - Number(isRequired(ex[a]))) || a - b);
}

/** 次数区间在 RANGES 里的位置 */
export const rangeIndexOf = (e: PlanExercise): number => Math.max(0, RANGES.findIndex(r => r[1] === e.lo));

export { FEELS };
