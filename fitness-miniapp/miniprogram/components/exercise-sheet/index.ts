// 加 / 调整动作：名称（加的时候可从动作库选）、器械（决定加重档位）、每组次数、必练或选练、组数；调整时可以前移、后移、移除。
// context = train：在训练页改今天的动作；plan：在「训练计划」里改某一天
import { note } from '../../store/actions';
import { getState } from '../../store/index';
import { addExercise, moveExercise, removeExercise, updateExercise } from '../../store/plan';
import { LIB, RANGES } from '../../utils/constants';
import { C } from '../../utils/colors';
import { isRequired, rangeIndexOf } from '../../utils/training';
import { EQUIP_KEYS, EQUIPS, equipOf } from '../../utils/equipment';
import type { Equip } from '../../utils/equipment';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    show: { type: Boolean, value: false },
    /** 计划里的第几天 */
    di: { type: Number, value: 0 },
    /** 第几个动作；-1 = 新加 */
    ei: { type: Number, value: -1 },
    context: { type: String, value: 'train' }
  },
  data: { form: { name: '', rg: 1, n: 3, req: null as boolean | null, equip: null as Equip | null }, cur: -1, v: {} as Record<string, any> },
  observers: {
    show(v: boolean) {
      if (!v) return;
      const { di, ei } = this.data, e = ei >= 0 ? getState().plan[di].ex[ei] : null;
      this.setData({ cur: ei, form: e ? { name: e.name, rg: rangeIndexOf(e), n: e.n, req: null, equip: e.equip || null } : { name: '', rg: 1, n: 3, req: null, equip: null } });
      this.render();
    }
  },
  methods: {
    render() {
      const s = getState(), { di, cur, form, context } = this.data, day = s.plan[di], add = cur < 0, train = context === 'train';
      const target = add ? null : day.ex[cur];
      const req = form.req ?? (target ? isRequired(target) : RANGES[form.rg][3]);
      const eq = form.equip || equipOf({ name: form.name });
      const sel = (on: boolean) => ({ bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n400 });
      this.setData({
        v: {
          title: train ? (add ? '添加动作' : '调整动作') : (add ? `给${day.day}日加动作` : `调整 · ${day.day}日`),
          lib: add ? LIB.filter(n => !day.ex.some(e => e.name === n)).map(n => ({ n, ...sel(form.name === n) })) : [],
          ranges: RANGES.map(([l, , , big], i) => ({ i, l: `${l} 下`, sub: big ? '大动作' : '小动作', ...sel(form.rg === i) })),
          equips: EQUIP_KEYS.map(k => ({ k, l: EQUIPS[k].l, ...sel(eq === k) })),
          equipAuto: !form.equip && !!form.name.trim(),
          reqs: ([['必练', '每次都要做完', true], ['选练', '时间不够可以跳过', false]] as [string, string, boolean][]).map(([l, sub, val]) => ({ l, sub, val, ...sel(req === val) })),
          editOn: !add && day.ex.length > 1,
          saveText: add ? (train ? '加到今天' : '添加') : '保存'
        }
      });
    },
    onName(e: WechatMiniprogram.Input) { this.setData({ 'form.name': e.detail.value }); this.render(); },
    onEquip(e: WechatMiniprogram.TouchEvent) { this.setData({ 'form.equip': e.currentTarget.dataset.k }); this.render(); },
    onLib(e: WechatMiniprogram.TouchEvent) { this.setData({ 'form.name': e.currentTarget.dataset.n }); this.render(); },
    onRange(e: WechatMiniprogram.TouchEvent) { this.setData({ 'form.rg': e.currentTarget.dataset.i }); this.render(); },
    onReq(e: WechatMiniprogram.TouchEvent) { this.setData({ 'form.req': e.currentTarget.dataset.val }); this.render(); },
    onMinus() { this.setData({ 'form.n': Math.max(1, this.data.form.n - 1) }); },
    onPlus() { this.setData({ 'form.n': Math.min(8, this.data.form.n + 1) }); },
    onMove(e: WechatMiniprogram.TouchEvent) {
      const j = moveExercise(this.data.di, this.data.cur, Number(e.currentTarget.dataset.d), this.data.context === 'train');
      this.setData({ cur: j });
      this.triggerEvent('change');
    },
    onRemove() {
      if (removeExercise(this.data.di, this.data.cur, this.data.context === 'train')) { this.triggerEvent('change'); this.triggerEvent('close'); }
    },
    onSave() {
      const { di, cur, form, context } = this.data;
      if (!form.name.trim()) return;
      const f = { name: form.name, rg: form.rg, n: form.n, req: form.req == null ? undefined : form.req, equip: form.equip || undefined };
      if (cur < 0) addExercise(di, f, context === 'train');
      else updateExercise(di, cur, f);
      if (context === 'plan') note('✓', cur < 0 ? `已加到${getState().plan[di].day}日` : '已保存');
      this.triggerEvent('change');
      this.triggerEvent('close');
    },
    onClose() { this.triggerEvent('close'); }
  }
});
