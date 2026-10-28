// 器械与加重档位：建议的重量必须是健身房真实能拿到的重量。
//   杠铃 / 史密斯：最小片 1.25 kg，两边各加一片 → 总重 +2.5 kg
//   哑铃（记每只手的重量）：10 kg 以下多为 1 kg 一档；10 kg 及以上常见 2.5 kg 一档（10、12.5、15、17.5、20、22.5…）
//   固定器械（配重片）：一格 5 kg；绳索 / 拉力器：一格 2.5 kg
//   自重：不加重量，加次数
// 动作可以在计划里手动指定器械（PlanExercise.equip），没指定时按名字识别。
// 旧版计划模板里的 step（固定 1 kg）不再使用：哑铃过了 10 kg 就没有 1 kg 一档了。
import type { PlanExercise } from './constants';

export type Equip = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith' | 'body';

/** l = 名称；how = 加一档时具体怎么做 */
export const EQUIPS: Record<Equip, { l: string; how: string }> = {
  barbell: { l: '杠铃', how: '两边各加一片 1.25 kg' },
  smith: { l: '史密斯', how: '两边各加一片 1.25 kg' },
  dumbbell: { l: '哑铃', how: '换下一对哑铃' },
  machine: { l: '器械', how: '配重片往下插一格' },
  cable: { l: '绳索', how: '配重片往下插一格' },
  body: { l: '自重', how: '加次数' }
};
export const EQUIP_KEYS = Object.keys(EQUIPS) as Equip[];

/** 按动作名识别器械（顺序有讲究：先认明确写了器械的，再按常见做法归类） */
export function guessEquip(name: string): Equip {
  if (/史密斯/.test(name)) return 'smith';
  if (/器械|腿举|腿弯举|腿屈伸|坐姿推|蝴蝶机|夹胸机|悍马/.test(name)) return 'machine';
  if (/绳索|拉力|下压|面拉|高位下拉|坐姿划船|龙门架/.test(name)) return 'cable';
  if (/哑铃|侧平举|飞鸟|弯举|高脚杯|保加利亚|上斜卧推/.test(name)) return 'dumbbell';
  if (/引体|俯卧撑|卷腹|平板支撑|举腿|臂屈伸|双杠|自重/.test(name)) return 'body';
  return 'barbell';
}

export const equipOf = (e: Pick<PlanExercise, 'name' | 'equip'>): Equip => e.equip || guessEquip(e.name);

/** 从当前重量往上加一档要加多少 kg */
export function stepFor(e: Pick<PlanExercise, 'name' | 'equip'>, w: number): number {
  switch (equipOf(e)) {
    case 'dumbbell': return w < 10 ? 1 : 2.5;
    case 'machine': return 5;
    case 'cable': return 2.5;
    case 'body': return 2.5; // 负重（腰挂 / 夹哑铃）时的档位
    default: return 2.5;
  }
}

/** 把任意重量对齐到这个器械真实存在的重量（就近取整档） */
export function snapWeight(e: Pick<PlanExercise, 'name' | 'equip'>, w: number): number {
  if (w <= 0) return 0;
  const st = stepFor(e, w);
  return Math.max(st, Math.round(Math.round(w / st) * st * 100) / 100);
}

/** 加一档后的重量 */
export const nextWeight = (e: Pick<PlanExercise, 'name' | 'equip'>, w: number): number => snapWeight(e, w + stepFor(e, w));
/** 减一档后的重量（按减完那一侧的档位：10 kg 哑铃往下是 9 kg） */
export const prevWeight = (e: Pick<PlanExercise, 'name' | 'equip'>, w: number): number => (w > 0 ? snapWeight(e, w - stepFor(e, Math.max(0, w - 0.01))) : 0);

/**
 * 加一档的幅度是否「跳得大」（超过当前重量的 8%，比如 20 kg 哑铃换 22.5 kg 是 +12.5%）。
 * 跳得大时先用双进阶：同重量把次数做到上限 +2，再换重量。
 */
export function bigJump(e: Pick<PlanExercise, 'name' | 'equip'>, w: number): boolean {
  return w > 0 && stepFor(e, w) / w > 0.08;
}

/** 给 AI 看的器械说明，如「哑铃，每只手 20 kg，加一档 = 换 22.5 kg 的哑铃」 */
export function equipNote(e: Pick<PlanExercise, 'name' | 'equip'>, w: number): string {
  const q = equipOf(e), E = EQUIPS[q];
  if (q === 'body' && !w) return '自重，加次数，不加重量';
  return `${E.l}${q === 'dumbbell' ? '（记每只手的重量）' : ''}，最小加一档 ${stepFor(e, w)} kg（${E.how}）`;
}
