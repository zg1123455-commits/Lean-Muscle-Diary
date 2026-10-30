// 训练计划：每周七天各练哪个训练日、训练日的增删改名和动作（展开后可改、可加）、换模板
import { getState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { notify, recommendedDays, setWeekday, useRecommendedSchedule } from '../../store/actions';
import { addDay, applyTemplate, copyDay, moveDay, removeDay, renameDay } from '../../store/plan';
import { C } from '../../utils/colors';
import { DAY_NAME_MAX, MAX_PLAN_DAYS, TEMPLATES, WD } from '../../utils/constants';
import { haptic } from '../../utils/device';
import { exerciseRows, weekRows } from '../../utils/view-helpers';

/** 弹出带输入框的对话框，确定返回填的内容，取消返回 null */
const ask = (title: string, value: string, placeholder: string): Promise<string | null> => new Promise(res => {
  wx.showModal({ title, editable: true, content: value, placeholderText: placeholder, success: r => res(r.confirm ? String(r.content || '') : null), fail: () => res(null) });
});

Page(storePage({
  data: { week: [], days: [], exSheet: { show: false, di: 0, ei: -1 }, chevColor: C.n500 } as Record<string, any>,
  ui: null as unknown as { open: Record<number, boolean> },

  onLoad() { this.ui = { open: {} }; },
  render() {
    const s = getState(), rec = recommendedDays(s.plan.length);
    update(this as any, {
      schedTxt: `${s.sched.mode === 'rec' ? '推荐安排' : '自选'} · 每周 ${s.sched.days.length} 练`,
      recOn: s.sched.mode !== 'rec',
      recTxt: `恢复推荐：${rec.map(d => WD[d].slice(1)).join('、')}，依次练各训练日 ›`,
      week: weekRows(s),
      canAdd: s.plan.length < MAX_PLAN_DAYS,
      days: s.plan.map((d, i) => ({
        i, day: d.day, sub: d.sub || '未写说明', cnt: `${d.ex.length} 个动作`, open: !!this.ui.open[i], chev: this.ui.open[i] ? 'rotate(90deg)' : 'none',
        list: exerciseRows(d)
      }))
    });
  },

  /** 某一天练什么：训练日列表 + 休息 */
  onWeekday(e: WechatMiniprogram.TouchEvent) {
    const wd = e.currentTarget.dataset.wd as number, s = getState(), items = [...s.plan.map(d => d.day), '休息'];
    wx.showActionSheet({
      itemList: items,
      success: r => {
        const idx = r.tapIndex < s.plan.length ? r.tapIndex : -1;
        if (!setWeekday(wd, idx)) { notify('至少留一天', '每周至少要有一个训练日'); return; }
        haptic('soft');
      }
    });
  },
  onUseRec() { useRecommendedSchedule(); haptic('soft'); },

  onToggle(e: WechatMiniprogram.TouchEvent) {
    const i = e.currentTarget.dataset.i;
    this.ui.open = { ...this.ui.open, [i]: !this.ui.open[i] };
    this.render();
  },

  /** 训练日操作：改名、改说明、上移、下移、复制、删除 */
  onDayMenu(e: WechatMiniprogram.TouchEvent) {
    const di = e.currentTarget.dataset.i as number;
    wx.showActionSheet({
      itemList: ['改名', '改说明', '上移', '下移', '复制', '删除'],
      success: async r => {
        const d = getState().plan[di];
        if (r.tapIndex === 0) {
          const v = await ask('训练日名称', d.day, `最多 ${DAY_NAME_MAX} 个字，比如「上肢A」`);
          if (v != null) { if (v.trim()) renameDay(di, v, d.sub); else notify('名称不能空', '写一个名字，比如「推」'); }
        } else if (r.tapIndex === 1) {
          const v = await ask('说明', d.sub, '练哪些部位，比如「胸 / 肩 / 三头」');
          if (v != null) renameDay(di, d.day, v);
        } else if (r.tapIndex === 2 || r.tapIndex === 3) {
          moveDay(di, r.tapIndex === 2 ? -1 : 1);
          this.ui.open = {};
        } else if (r.tapIndex === 4) {
          if (!copyDay(di)) notify('训练日已满', `最多 ${MAX_PLAN_DAYS} 个训练日`);
          this.ui.open = {};
        } else if (r.tapIndex === 5) {
          if (getState().plan.length <= 1) { notify('不能删除', '至少要留一个训练日'); return; }
          wx.showModal({
            title: `删除「${d.day}」？`, content: '每周安排里练这一天的日子，会改成依次练剩下的训练日。已有的训练记录不受影响。', confirmText: '删除', confirmColor: '#e5484d',
            success: m => { if (m.confirm) { removeDay(di); this.ui.open = {}; haptic('firm'); } }
          });
        }
      }
    });
  },
  async onAddDay() {
    const v = await ask('新增训练日', '', `最多 ${DAY_NAME_MAX} 个字，比如「手臂」`);
    if (v == null) return;
    if (!v.trim()) { notify('名称不能空', '写一个名字，比如「手臂」'); return; }
    const i = addDay(v);
    if (i < 0) { notify('训练日已满', `最多 ${MAX_PLAN_DAYS} 个训练日`); return; }
    this.ui.open = { [i]: true };
    this.render();
    notify('已添加', '先放了一个俯卧撑，点「+ 添加动作」换成你要练的');
  },
  onTemplate() {
    wx.showActionSheet({
      itemList: TEMPLATES.map(t => `${t[1]} · ${t[2]}`),
      success: r => {
        const t = TEMPLATES[r.tapIndex];
        wx.showModal({
          title: `换成「${t[1]}」？`, content: '现在的训练日和动作会被替换，每周安排改成推荐安排。已有的训练记录不受影响。', confirmText: '换',
          success: m => { if (m.confirm) { applyTemplate(t[0]); this.ui.open = {}; haptic('firm'); } }
        });
      }
    });
  },

  onEdit(e: WechatMiniprogram.TouchEvent) { const { di, ei } = e.currentTarget.dataset; this.setData({ exSheet: { show: true, di, ei } }); },
  onAdd(e: WechatMiniprogram.TouchEvent) { this.setData({ exSheet: { show: true, di: e.currentTarget.dataset.di, ei: -1 } }); },
  onSheetClose() { this.setData({ 'exSheet.show': false }); }
}));
