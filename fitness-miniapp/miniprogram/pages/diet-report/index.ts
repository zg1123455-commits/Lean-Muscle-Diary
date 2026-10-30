// 饮食报表：近 7 天 / 30 天每天的热量、蛋白质、膳食纤维柱状图（带目标线），日均、达标天数、三大营养素占比、吃得最多的几样
import { getState } from '../../store/index';
import { records } from '../../store/records';
import { cachedCatalog } from '../../services/catalog';
import { C, chipColors } from '../../utils/colors';
import { addDays, todayIso } from '../../utils/date';
import { dietReport } from '../../utils/diet-report';
import { thousands } from '../../utils/format';
import { dailyTargets, FIBER_GOAL } from '../../utils/nutrition';

const RANGES: [string, number][] = [['近 7 天', 7], ['近 30 天', 30]];
const METRICS: [string, string, string][] = [['kcal', '热量', 'kcal'], ['p', '蛋白质', 'g'], ['fiber', '膳食纤维', 'g']];

Page({
  data: { rg: 0, mt: 1, v: {} as Record<string, any> },

  onShow() { this.render(); },
  onRange(e: WechatMiniprogram.TouchEvent) { this.setData({ rg: Number(e.currentTarget.dataset.i) }); this.render(); },
  onMetric(e: WechatMiniprogram.TouchEvent) { this.setData({ mt: Number(e.currentTarget.dataset.i) }); this.render(); },

  render() {
    const { rg, mt } = this.data, n = RANGES[rg][1], to = todayIso(), from = addDays(to, 1 - n), T = dailyTargets(getState());
    const r = dietReport(records.meals, from, to, T.p, cachedCatalog('food'));
    const [key, label, unit] = METRICS[mt], goal = key === 'kcal' ? T.kcal : key === 'p' ? T.p : FIBER_GOAL;
    const max = Math.max(goal * 1.2, ...r.days.map(d => (d as any)[key] as number)) || 1;
    this.setData({
      v: {
        ranges: RANGES.map(([l], i) => ({ i, l, ...chipColors(i === rg, C.n400) })),
        metrics: METRICS.map(([, l], i) => ({ i, l, ...chipColors(i === mt, C.n400) })),
        bars: r.days.map(d => { const val = (d as any)[key] as number; return { d: d.d, h: Math.round(val / max * 100), on: val >= goal, lbl: n <= 7 || d.d.endsWith('-01') || d.d === to ? d.lbl : '' }; }),
        goalPos: Math.round(goal / max * 100), goalTxt: `目标 ${thousands(goal)} ${unit}`, chartT: `每天${label}`,
        stats: [
          ['记了几天', `${r.logged} / ${n}`], ['日均热量', `${thousands(r.avg.kcal)} kcal`], ['日均蛋白质', `${r.avg.p} g`],
          ['蛋白质达标', `${r.hit} 天`], ['日均膳食纤维', `${r.avg.fiber} g`], ['纤维目标', `${FIBER_GOAL} g / 天`]
        ].map(([l, val]) => ({ l, val })),
        macro: r.macro ? [['蛋白质', r.macro.p, '#a99bfd'], ['脂肪', r.macro.fat, '#ffb35c'], ['碳水', r.macro.carb, '#54c9e3']].map(([l, pct, c]) => ({ l, pct, c })) : null,
        top: r.top.map(([name, cnt], i) => ({ i: i + 1, name, cnt: `${cnt} 次` })),
        empty: !r.logged
      }
    });
  }
});
