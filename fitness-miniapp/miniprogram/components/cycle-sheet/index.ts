// 周期总结弹层（每 4 周一次）：训练次数、主要动作的重量变化、体重腰围变化，可生成分享图
import { notify } from '../../store/actions';
import { records } from '../../store/records';
import { oneDecimal } from '../../utils/format';

function buildView() {
  const c = records.cycle, done = c.done, planned = c.planned;
  const bars = c.pr.map(([n, v]) => { const [a, b] = (v.match(/[\d.]+/g) || ['0', '0']).map(Number); return { n, a, b }; });
  const mx = Math.max(1, ...bars.map(x => x.b));
  return {
    k: c.k, ai: c.ai, num: String(done),
    sub: `次训练 · ${done >= planned ? '4 周一次没落' : `计划 ${planned} 次`}`,
    dots: Array.from({ length: Math.min(planned, 12) }, (_, i) => ({ i, on: i < done })),
    bars: bars.map(x => ({ n: x.n, old: Math.round(x.a / mx * 100), gain: Math.round((x.b - x.a) / mx * 100), d: x.b > x.a ? `+${oneDecimal(x.b - x.a)} kg` : '持平' })),
    big: c.big.map(([l, v, u]) => ({ l, v, u }))
  };
}

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: { show: { type: Boolean, value: false } },
  data: { v: null as ReturnType<typeof buildView> | null },
  observers: { show(on: boolean) { if (on) this.setData({ v: buildView() }); } },
  methods: {
    onClose() { this.triggerEvent('close'); },
    onShare() {
      this.triggerEvent('close');
      notify('✓', '分享图已生成 · 长按保存到相册');
    }
  }
});
