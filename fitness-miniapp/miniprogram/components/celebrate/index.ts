// 庆祝动画（全屏）：练完训练、打卡、记餐、蛋白质达标。读全局状态里的 celebrate
//   · rocket：火箭升空 + 彩纸 + 数字滚动（打卡、记餐）
//   · 普通：火焰 + 彩纸（练完训练）
import { closeCelebrate } from '../../store/actions';
import { getState, subscribe } from '../../store/index';
import type { Celebrate } from '../../store/state';
import { C } from '../../utils/colors';

const ROCKET_COLORS = [C.accent, C.accent300, C.text, C.accent600];
const FIRE_COLORS = [C.accent, C.accent300, C.accent500, C.text];

/** 彩纸：n 片，均匀散开 */
function confetti(n: number, base: number, spread: number, step: number, colors: string[], delay: number, maxDelayStep: number, mod: number, yOffset: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, d = base + (i * step % spread), s = 5 + i % 4 * 2;
    return {
      style: `width:${s}px;height:${s}px;margin:${-s / 2}px;border-radius:${i % 3 ? '50%' : '2px'};background:${colors[i % 4]};` +
        `--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d) + yOffset}px;animation-delay:${delay + (i % mod) * maxDelayStep}s`
    };
  });
}

Component({
  options: { styleIsolation: 'apply-shared', virtualHost: true },
  data: { c: null as Record<string, any> | null, fireColor: C.accent },
  lifetimes: {
    attached() {
      this.render(getState().celebrate);
      (this as any).unsub = subscribe(s => { if (!this.data.c || !s.celebrate || s.celebrate.id !== this.data.c.id) this.render(s.celebrate); });
    },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  methods: {
    render(c: Celebrate | null) {
      if (!c) { this.setData({ c: null }); return; }
      const view: Record<string, any> = { ...c };
      if (c.rocket) {
        view.parts = confetti(28, 90, 70, 41, ROCKET_COLORS, 1.0, 0.03, 6, -20);
        view.smoke = Array.from({ length: 10 }, (_, i) => ({ style: `--dx:${Math.round((i - 4.5) * 24)}px;--dy:${-10 - (i % 3) * 16}px;animation-delay:${0.15 + i * 0.05}s` }));
        if (c.meal) {
          const { a, b, t } = c.meal;
          view.mealOld = a < t ? `width:${Math.min(100, a / t * 100)}%` : '';
          view.mealNew = `left:${a < t ? a / t * 100 : 0}%;width:${a < t ? Math.min(100, b / t * 100) - a / t * 100 : 100}%`;
          view.mealLeft = b >= t ? '已达标' : `还差 ${t - b} g`;
          view.mealLeftFg = b >= t ? C.accent200 : C.n400;
        }
        if (c.week) view.week = c.week.map(d => ({ ...d, cls: d.today ? 'wk-dot today' : 'wk-dot', bg: d.on ? C.accent : C.n800 }));
      } else {
        view.parts = confetti(18, 78, 50, 37, FIRE_COLORS, 0.15, 0.04, 5, 0);
      }
      view.hasPrev = c.prev != null;
      this.setData({ c: view });
    },
    onContinue() { closeCelebrate(); }
  }
});
