// 「哪里不舒服？」：标记部位和程度，相关动作今天自动暂停；剧痛时全部暂停并提示就医
import { setGame, togglePain } from '../../store/actions';
import { getState, subscribe } from '../../store/index';
import { PAIN } from '../../utils/constants';
import { C } from '../../utils/colors';
import { currentPlan, painOf } from '../../utils/training';
import { haptic } from '../../utils/device';

const LEVELS = ['酸胀', '明显疼痛', '剧痛 · 麻木 · 肿胀'];

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: { show: { type: Boolean, value: false } },
  data: { v: {} as Record<string, any> },
  lifetimes: {
    attached() { (this as any).unsub = subscribe(() => { if (this.data.show) this.render(); }); },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  observers: { show(v: boolean) { if (v) this.render(); } },
  methods: {
    render() {
      const s = getState(), g = s.game, lv = g.painLvl || 0;
      const hit = [...new Set(currentPlan(s).ex.map(e => e.name).filter(n => painOf(s, n)))];
      const text = lv === 2 ? '今天的训练已全部暂停。'
        : `已标记${g.pain.join('、')}${['酸胀', '明显疼痛'][lv]}。${hit.length ? '今天暂停：' + hit.join('、') + '。' : '今天的动作不受影响。'}${lv ? '休息 48 小时没有好转，请去医院骨科或运动医学科检查。' : '训练后 1–3 天的酸胀通常会自己消退；超过一周或加重，请去医院检查。'}`;
      this.setData({
        v: {
          parts: PAIN.map(([k]) => ({ l: k, bd: g.pain.includes(k) ? C.accent : C.divider, fg: g.pain.includes(k) ? C.accent200 : C.n400 })),
          on: g.pain.length > 0,
          levels: LEVELS.map((l, i) => ({ l, i, bd: lv === i ? C.accent : C.divider, fg: lv === i ? C.accent200 : C.n400 })),
          text, red: g.pain.length > 0 && lv === 2
        }
      });
    },
    onPart(e: WechatMiniprogram.TouchEvent) { haptic('faint'); togglePain(e.currentTarget.dataset.l); },
    onLevel(e: WechatMiniprogram.TouchEvent) { haptic('faint'); setGame({ painLvl: e.currentTarget.dataset.i }); },
    onClose() { this.triggerEvent('close'); }
  }
});
