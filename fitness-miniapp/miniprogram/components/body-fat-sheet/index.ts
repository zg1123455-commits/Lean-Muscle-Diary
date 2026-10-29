// 体脂率：软尺围度法（美国海军公式）或 BMI 估算；也可以直接填体脂秤的数值
import { awardXp, setNumber } from '../../store/actions';
import { getState, setState, subscribe } from '../../store/index';
import { bmiBodyFat, bodyFatCategory, navyBodyFat } from '../../utils/body-fat';
import { C } from '../../utils/colors';
import { oneDecimal } from '../../utils/format';

type Field = { g: 'profile' | 'body'; k: string; l: string; u: string };

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: { show: { type: Boolean, value: false } },
  data: { mode: 'navy', v: {} as Record<string, any>, pad: { show: false, key: '', label: '', unit: '', value: null as number | null, decimal: true } },
  lifetimes: {
    attached() { (this as any).unsub = subscribe(() => { if (this.data.show) this.render(); }); },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  observers: { show(v: boolean) { if (v) { this.setData({ mode: 'navy' }); this.render(); } } },
  methods: {
    render() {
      const s = getState(), p = s.profile, b = s.body as any, navy = this.data.mode === 'navy';
      const r = navy ? navyBodyFat(p.sex, p.height, b.neck, b.waist, b.hip) : bmiBodyFat(p.sex, p.height, p.weight, p.age);
      const fields: Field[] = navy
        ? [{ g: 'profile', k: 'height', l: '身高', u: 'cm' }, { g: 'body', k: 'neck', l: '颈围', u: 'cm' }, { g: 'body', k: 'waist', l: '腰围', u: 'cm' }, ...(p.sex === '女' ? [{ g: 'body', k: 'hip', l: '臀围', u: 'cm' } as Field] : [])]
        : [{ g: 'profile', k: 'height', l: '身高', u: 'cm' }, { g: 'profile', k: 'weight', l: '体重', u: 'kg' }, { g: 'profile', k: 'age', l: '年龄', u: '岁' }];
      this.setData({
        v: {
          modes: [['navy', '软尺围度法'], ['bmi', 'BMI 估算']].map(([k, l]) => ({ k, l, bd: this.data.mode === k ? C.accent : C.divider, fg: this.data.mode === k ? C.accent200 : C.n400 })),
          fields: fields.map(f => { const val = (s as any)[f.g][f.k]; return { ...f, v: val == null ? '—' : oneDecimal(val), fg: val == null ? C.n500 : C.text }; }),
          how: navy ? `美国海军公式，只要一根软尺。颈围量喉结下方，腰围量肚脐一圈${p.sex === '女' ? '，臀围量最宽处' : ''}。误差约 ±3%。` : 'Deurenberg 公式：按 BMI、年龄、性别推算，不用任何工具。肌肉量大的人会算高，误差约 ±5%。',
          res: r == null ? '—' : oneDecimal(r),
          cat: r == null ? (navy ? '填好颈围和腰围后自动算' : '') : `${p.sex}性 · ${bodyFatCategory(p.sex, r)}`,
          value: r
        }
      });
    },
    onMode(e: WechatMiniprogram.TouchEvent) { this.setData({ mode: e.currentTarget.dataset.k }); this.render(); },
    onField(e: WechatMiniprogram.TouchEvent) {
      const { g, k, l, u } = e.currentTarget.dataset;
      this.setData({ pad: { show: true, key: `${g}.${k}`, label: l, unit: u, value: (getState() as any)[g][k], decimal: true } });
    },
    onPadConfirm(e: WechatMiniprogram.CustomEvent) {
      // 直接填体脂率：记录后关掉整个弹层（和记其他身体数据一样 +5 积分）
      const manual = (this as any).manual;
      (this as any).manual = false;
      setNumber(this.data.pad.key, this.data.pad.label, e.detail.value, !manual);
      this.setData({ 'pad.show': false });
      if (manual) this.triggerEvent('close');
    },
    onPadClose() { this.setData({ 'pad.show': false }); },
    /** 有体脂秤：直接填 */
    onManual() {
      this.setData({ pad: { show: true, key: 'body.bf', label: '体脂率', unit: '%', value: getState().body.bf, decimal: true } });
      (this as any).manual = true;
    },
    onUse() {
      const r = this.data.v.value;
      if (r == null) return;
      setState(s => ({ body: { ...s.body, bf: Math.round(r * 10) / 10 } }));
      this.triggerEvent('close');
      awardXp(5, '体脂率已记录');
    },
    onClose() { this.triggerEvent('close'); }
  }
});
