// 「今天状态」：体重、睡眠、精神、喝水、补剂、身体（首页「今天状态」和打卡面板共用）
import { addWater, markStatus, notify } from './actions';
import { getState, setState } from './index';
import type { AppState } from './state';
import { C, chipColors } from '../utils/colors';
import { oneDecimal, thousands } from '../utils/format';
import { waterGoal } from '../utils/nutrition';

export interface StatusOption { l: string; bd: string; fg: string; bg: string }
export interface StatusRow {
  key: 'weight' | 'sleep' | 'energy' | 'water' | 'supp' | 'body';
  l: string; v: string; done: boolean;
  mark: string; mbd: string; mbg: string; fg: string;
  /** 喝水：显示推荐量和计算明细 */
  subOn: boolean; sub: string; expOn: boolean; exp: { l: string; v: string }[];
  opts: StatusOption[];
}

const statusOption = (l: string, on: boolean): StatusOption => ({ l, ...chipColors(on) });

/** @param waterOpen 喝水明细是否展开（页面状态） */
export function statusRows(s: AppState, waterOpen = false): StatusRow[] {
  const B = s.body, q = s.qc || {}, pain = s.game.pain, WG = waterGoal(s), wg = WG.g, wv = B.water || 0;
  const rows: Omit<StatusRow, 'mark' | 'mbd' | 'mbg' | 'fg'>[] = [
    {
      key: 'weight', l: '体重', v: B.weight != null ? `${oneDecimal(B.weight)} kg` : '还没称', done: q.weight != null,
      subOn: false, sub: '', expOn: false, exp: [],
      opts: q.weight != null ? [statusOption('改', false)] : [statusOption('同昨天', false), statusOption('改', false)]
    },
    {
      key: 'sleep', l: '睡眠', v: q.sleep != null ? `${oneDecimal(B.sleep || 0)} 小时` : '还没记', done: q.sleep != null,
      subOn: false, sub: '', expOn: false, exp: [],
      opts: [6, 7, 8].map(hr => statusOption(hr === 8 ? '8h+' : hr + 'h', q.sleep != null && B.sleep === hr))
    },
    {
      key: 'energy', l: '精神', v: q.energy != null ? ['很累', '一般', '很好'][q.energy] : '还没记', done: q.energy != null,
      subOn: false, sub: '', expOn: false, exp: [],
      opts: ['累', '一般', '好'].map((l, i) => statusOption(l, q.energy === i))
    },
    {
      key: 'water', l: '喝水', v: `${thousands(wv)} / ${thousands(wg)} ml`, done: wv >= wg,
      subOn: true, sub: `推荐 ${thousands(wg)} ml · 自动调节 ${waterOpen ? '收起' : '›'}`, expOn: waterOpen,
      exp: WG.parts.map(([l, v], i) => ({ l, v: (i && v > 0 ? '+' : '') + thousands(v) + ' ml' })).concat([{ l: '今天推荐', v: thousands(wg) + ' ml' }]),
      opts: [statusOption('+1 杯', false)]
    },
    {
      key: 'supp', l: '补剂', v: [s.supp.whey && '蛋白粉', s.supp.creatine && '肌酸'].filter(Boolean).join('·') || '没吃', done: !!(s.supp.whey || s.supp.creatine),
      subOn: false, sub: '', expOn: false, exp: [],
      opts: [statusOption('蛋白粉', !!s.supp.whey), statusOption('肌酸', !!s.supp.creatine)]
    },
    {
      key: 'body', l: '身体', v: pain.length ? `${pain.join('、')}不适` : q.body != null ? '没事' : '还没记', done: q.body != null || pain.length > 0,
      subOn: false, sub: '', expOn: false, exp: [],
      opts: pain.length ? [statusOption('改', true)] : [statusOption('没事', q.body != null), statusOption('有点', false)]
    }
  ];
  return rows.map(r => ({ ...r, mark: r.done ? '✓' : '', mbd: r.done ? C.accent : C.n600, mbg: r.done ? C.accent : 'transparent', fg: r.done ? C.text : C.n500 }));
}

/** 需要页面配合的后续动作：打开体重键盘 / 打开不适弹层 */
export type StatusIntent = 'pad-weight' | 'pain' | null;

/** 点了某一项的某个选项 */
export function applyStatusOption(key: StatusRow['key'], index: number): StatusIntent {
  const s = getState(), q = s.qc || {};
  switch (key) {
    case 'weight':
      if (q.weight != null) return 'pad-weight';
      markStatus('weight', true);
      return index === 1 ? 'pad-weight' : null;
    case 'sleep': {
      const hr = [6, 7, 8][index];
      setState(st => ({ body: { ...st.body, sleep: hr } }));
      markStatus('sleep', true);
      return null;
    }
    case 'energy':
      markStatus('energy', index);
      return null;
    case 'water': {
      const wg = waterGoal(s).g, wv = s.body.water || 0;
      notify('+250 ml', `喝水 ${thousands(wv + 250)} / ${thousands(wg)} ml`);
      addWater(250, wg);
      return null;
    }
    case 'supp': {
      const k = index === 0 ? 'whey' : 'creatine';
      setState(st => ({ supp: { ...st.supp, [k]: !st.supp[k] } }));
      return null;
    }
    case 'body':
      if (s.game.pain.length || index === 1) return 'pain';
      markStatus('body', true);
      return null;
  }
  return null;
}
