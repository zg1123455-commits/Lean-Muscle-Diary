// 折线图（动作重量曲线、体重曲线）：把记录换算成 SVG 坐标，点哪个点显示那次的数值
import { DAY_MS, daysBetween, monthDay, today } from './date';
import { oneDecimal } from './format';
import type { ChartRow } from '../store/records';

export const CHART_W = 354;
export const CHART_H = 140;
const PAD = 16;

export interface ChartView {
  pts: string;
  hits: { x: number; w: number }[];
  dots: { x: number; y: number; r: number; d: string }[];
  tipOn: boolean;
  tip: { x?: number; rx?: number; ry?: number; tx?: number; ty1?: number; ty2?: number; t1?: string; t2?: string };
  first: ChartRow;
  last: ChartRow;
  n: number;
  span: number;
  info: string;
}

const emptyChart = (): ChartView => {
  const t = today();
  return { pts: '', hits: [], dots: [], tipOn: false, tip: {}, first: { v: 0, w: 0, r: 0, lbl: '', d: t }, last: { v: 0, w: 0, r: 0, lbl: '', d: t }, n: 0, span: 0, info: '还没有足够的记录' };
};

/**
 * @param rows   全部记录（按日期升序）
 * @param range  w1 近 7 天 / m1 近 30 天 / m3 近 90 天 / all 全部
 * @param sel    选中的点
 * @param fmt    提示框第一行（这次的数值）
 * @param diff   提示框第二行「较上次」的写法（不传时按重量差）
 */
export function buildChart(rows: ChartRow[], range: string, sel: number | null, fmt: (r: ChartRow) => string, diff?: (a: ChartRow, b: ChartRow) => string): ChartView {
  if (!rows || rows.length < 2) return emptyChart();
  const end = today().getTime();
  const days = ({ w1: 7, m1: 30, m3: 90 } as Record<string, number>)[range] || 0;
  const from = days ? new Date(end - (days - 1) * DAY_MS) : null, R = from ? rows.filter(r => r.d >= from) : rows, use = R.length >= 2 ? R : rows.slice(-2);
  const vs = use.map(r => r.v), mn = Math.min(...vs), mx = Math.max(...vs), sp = (mx - mn) || 1, n = use.length, step = (CHART_W - 2 * PAD) / (n - 1);
  const pts = use.map((r, i) => ({ x: Math.round(PAD + i * step), y: Math.round(PAD + 4 + (1 - (r.v - mn) / sp) * (CHART_H - 2 * PAD - 10)) }));
  const si = sel != null && sel < n ? sel : null, labeled = n > 8 ? [0, Math.floor(n / 2), n - 1] : use.map((_, i) => i);
  let tip: ChartView['tip'] = {};
  if (si != null) {
    const p = pts[si], r = use[si], rx = Math.min(CHART_W - 108, Math.max(0, p.x - 54)), ry = p.y > 64 ? p.y - 56 : p.y + 14;
    const d = si > 0 ? (diff ? diff(r, use[si - 1]) : (r.v - use[si - 1].v >= 0 ? '+' : '') + oneDecimal(Math.round((r.v - use[si - 1].v) * 10) / 10) + ' kg') : '';
    tip = { x: p.x, rx, ry, tx: rx + 10, ty1: ry + 19, ty2: ry + 35, t1: fmt(r), t2: `${r.lbl}${si > 0 ? ' · 较上次 ' + d : ''}` };
  }
  return {
    pts: pts.map(p => p.x + ',' + p.y).join(' '),
    hits: pts.map(p => ({ x: Math.round(p.x - step / 2), w: Math.max(6, Math.round(step)) })),
    dots: pts.map((p, i) => ({ x: p.x, y: p.y, r: si === i ? 5.5 : n > 12 ? (i === n - 1 ? 3.5 : 0) : 3.5, d: labeled.includes(i) ? use[i].lbl : '' })),
    tipOn: si != null, tip, first: use[0], last: use[n - 1], n,
    span: daysBetween(use[0].d, use[n - 1].d) + 1,
    info: `${monthDay(use[0].d)} – ${monthDay(use[n - 1].d)} · ${daysBetween(use[0].d, use[n - 1].d) + 1} 天`
  };
}
