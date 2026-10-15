// 训练计划：选训练日、每天的动作（展开后可改、可加）
import { getState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { toggleTrainingDay, useRecommendedSchedule } from '../../store/actions';
import { C } from '../../utils/colors';
import { dayChips, planList } from '../../utils/view-helpers';

Page({
  data: { days: [], plan: [], exSheet: { show: false, di: 0, ei: -1 }, chevColor: C.n500 } as Record<string, any>,
  ui: null as unknown as { open: Record<number, boolean> },

  onLoad() { this.ui = { open: {} }; connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState();
    update(this as any, {
      schedTxt: `${s.sched.mode === 'rec' ? '推荐安排' : '自选'} · 每周 ${s.sched.days.length} 练`,
      recOn: s.sched.mode !== 'rec',
      days: dayChips(s),
      plan: planList(s, this.ui.open)
    });
  },

  onToggleDay(e: WechatMiniprogram.TouchEvent) { toggleTrainingDay(e.currentTarget.dataset.k); },
  onUseRec() { useRecommendedSchedule(); },
  onToggle(e: WechatMiniprogram.TouchEvent) {
    const i = e.currentTarget.dataset.i;
    this.ui.open = { ...this.ui.open, [i]: !this.ui.open[i] };
    this.render();
  },
  onEdit(e: WechatMiniprogram.TouchEvent) { const { di, ei } = e.currentTarget.dataset; this.setData({ exSheet: { show: true, di, ei } }); },
  onAdd(e: WechatMiniprogram.TouchEvent) { this.setData({ exSheet: { show: true, di: e.currentTarget.dataset.di, ei: -1 } }); },
  onSheetClose() { this.setData({ 'exSheet.show': false }); }
});
