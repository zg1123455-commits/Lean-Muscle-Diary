// 个人纪录：主要动作的最好成绩（按估算 1RM）、区间内的提升、里程碑进度；其他动作显示最近一次。点卡片去看曲线
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { records } from '../../store/records';
import { C, chip } from '../../utils/colors';
import { MILESTONES } from '../../utils/constants';
import { DAY_MS, daysBetween, fromIso, monthDay, parseMonthDay, today } from '../../utils/date';
import { f1 } from '../../utils/format';
import { prRows } from '../../utils/progress';
import { e1rm } from '../../utils/training';

const RGS: [string, string][] = [['m1', '近 30 天'], ['m3', '近 90 天'], ['all', '全部']];

Page({
  data: { rgs: [], main: [], other: [] } as Record<string, any>,

  onLoad() { connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), rg = s.prRg || 'all', days = ({ m1: 30, m3: 90 } as Record<string, number>)[rg] || 0, end = today();
    const from = days ? new Date(end.getTime() - (days - 1) * DAY_MS) : null, start = fromIso(records.reportStart()), bw = s.profile.weight || 65;
    const { rows, recent } = prRows(s);
    update(this as any, {
      head: `${rows.length} 个动作的最好成绩`, sub: `近 30 天破纪录 ${recent} 次`,
      rgs: RGS.map(([k, l]) => ({ k, l, ...chip(rg === k, C.n400) })),
      info: from ? `${monthDay(from)} – ${monthDay(end)} · ${days} 天内的最好成绩` : `${monthDay(start)} – ${monthDay(end)} · 共 ${daysBetween(start, end) + 1} 天`,
      main: Object.entries(records.hist).map(([n, v]) => {
        const V = from ? v.filter(x => parseMonthDay(x[0]) >= from) : v, U = V.length ? V : v.slice(-1);
        let b = U[0];
        U.forEach(x => { if (e1rm(x[1], x[2]) > e1rm(b[1], b[2])) b = x; });
        const g = e1rm(b[1], b[2]) - e1rm(U[0][1], U[0][2]), ml = MILESTONES[n], tg = ml ? bw * ml[0] : 0;
        return {
          n, best: `${f1(b[1])} kg × ${b[2]}`, rm: `估算 1RM ${f1(e1rm(b[1], b[2]))} kg · ${b[0]}`,
          gain: g > 0.05 ? `↑ ${f1(g)} kg` : '持平', gFg: g > 0.05 ? C.accent300 : C.n500,
          ml: ml ? `目标 ${ml[1]} · ${f1(b[1])} / ${f1(tg)} kg` : '', pct: ml ? Math.min(100, Math.round(b[1] / tg * 100)) : 0
        };
      }),
      other: [...new Map(s.plan.flatMap(d => d.ex).filter(e => !records.hist[e.name] && e.last[1].length)
        .map(e => [e.name, { n: e.name, best: `${e.last[0] ? f1(e.last[0]) + ' kg' : '自重'} × ${Math.max(...e.last[1])}` }])).values()]
    });
  },
  onRange(e: WechatMiniprogram.TouchEvent) { setState({ prRg: e.currentTarget.dataset.k }); },
  onCard(e: WechatMiniprogram.TouchEvent) {
    const n = e.currentTarget.dataset.n;
    setState(s => ({ hEx: n, hxTracked: s.hxTracked.includes(n) ? s.hxTracked : [...s.hxTracked, n] }));
    wx.switchTab({ url: '/pages/progress/index' });
  }
});
