// 身体数据：体重曲线（近 7 天 / 近 30 天 / 全部），点曲线看当天体重
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { records } from '../../store/records';
import { buildChart } from '../../utils/chart';
import { C, chipColors } from '../../utils/colors';
import { oneDecimal } from '../../utils/format';

const RGS: [string, string][] = [['w1', '近 7 天'], ['m1', '近 30 天'], ['all', '全部']];
const signedKg = (v: number) => `${v >= 0 ? '+' : ''}${oneDecimal(Math.round(v * 10) / 10)}`;

Page(storePage({
  data: { rgs: [], chart: null } as Record<string, any>,
  ui: null as unknown as { sel: number | null },

  onLoad() { this.ui = { sel: null }; },
  render() {
    const s = getState(), rg = s.bwRg || 'm1', bc = buildChart(records.bodyWeights, rg, this.ui.sel, r => `${oneDecimal(r.v)} kg`);
    update(this as any, {
      now: bc.n ? `${oneDecimal(bc.last.v)} kg` : '—', gain: bc.n ? `${bc.span} 天 ${signedKg(bc.last.v - bc.first.v)} kg` : '',
      info: bc.n ? `${bc.info} · 早上空腹 · 点曲线看当天体重` : '至少记两天体重才有曲线。在首页「今天状态」里记体重。',
      rgs: RGS.map(([k, l]) => ({ k, l, ...chipColors(rg === k, C.n400) })),
      chart: bc.n ? bc : null
    });
  },
  onRange(e: WechatMiniprogram.TouchEvent) { this.ui.sel = null; setState({ bwRg: e.currentTarget.dataset.k }); },
  onPick(e: WechatMiniprogram.CustomEvent) { const i = e.detail.i; this.ui.sel = this.ui.sel === i ? null : i; this.render(); }
}));
