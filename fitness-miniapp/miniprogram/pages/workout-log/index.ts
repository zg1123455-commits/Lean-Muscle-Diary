// 训练记录：按周分组，展开看每个动作；编辑模式下可补录一次训练、删除整次或其中的动作（改动由 record-sync 同步到服务端）
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import type { AppState } from '../../store/state';
import { C } from '../../utils/colors';
import { recentDays } from '../../utils/date';
import { sessionWeeks } from '../../utils/progress';

interface LogUi { edit: boolean; all: boolean; open: Record<string, boolean>; sheet: { d: string; t: number } | null }

function buildView(s: AppState, ui: LogUi) {
  const weeks = sessionWeeks(s), sel = (on: boolean) => ({ bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n400 }), ss = ui.sheet;
  return {
    cnt: `${s.sess.length} 次`, edit: ui.edit, editTxt: ui.edit ? '完成' : '管理',
    weeks: weeks.slice(0, ui.all || ui.edit ? 99 : 2).map(w => ({
      ...w, items: w.items.map(x => ({ ...x, open: !!ui.open[x.id], chev: ui.open[x.id] ? 'rotate(90deg)' : 'none' }))
    })),
    moreOn: !ui.edit && weeks.length > 2, moreTxt: ui.all ? '收起' : `展开全部 ${s.sess.length} 次`,
    sheet: !!ss,
    days: ss ? recentDays(5).map(d => ({ l: d, ...sel(ss.d === d) })) : [],
    types: ss ? s.plan.map((d, i) => ({ i, l: d.day, ...sel(ss.t === i) })) : [],
    prev: ss ? s.plan[ss.t].ex.map(e => e.name).join('、') : '',
    chevColor: C.n500
  };
}

Page({
  data: { weeks: [], days: [], types: [], chevColor: C.n500 } as Record<string, any>,
  ui: null as unknown as LogUi,

  onLoad() { this.ui = { edit: false, all: false, open: {}, sheet: null }; connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() { update(this as any, buildView(getState(), this.ui)); },

  onToggleEdit() { this.ui.edit = !this.ui.edit; this.render(); },
  onMore() { this.ui.all = !this.ui.all; this.render(); },
  onToggle(e: WechatMiniprogram.TouchEvent) { const id = e.currentTarget.dataset.id; this.ui.open = { ...this.ui.open, [id]: !this.ui.open[id] }; this.render(); },
  onDel(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除这次训练', content: '删除后不能恢复，进步曲线会重新计算。', confirmText: '删除',
      success: r => { if (r.confirm) setState(s => ({ sess: s.sess.filter(x => String(x.id) !== id) })); }
    });
  },
  onDelEx(e: WechatMiniprogram.TouchEvent) {
    const { id, k } = e.currentTarget.dataset;
    setState(s => ({ sess: s.sess.map(x => (String(x.id) === id ? { ...x, ex: x.ex.filter((_, j) => j !== Number(k)) } : x)) }));
  },

  // ── 补录
  onAddOpen() { this.ui.sheet = { d: recentDays(1)[0], t: 0 }; this.render(); },
  onSheetClose() { this.ui.sheet = null; this.render(); },
  onDay(e: WechatMiniprogram.TouchEvent) { if (this.ui.sheet) { this.ui.sheet.d = e.currentTarget.dataset.l; this.render(); } },
  onType(e: WechatMiniprogram.TouchEvent) { if (this.ui.sheet) { this.ui.sheet.t = Number(e.currentTarget.dataset.i); this.render(); } },
  /** 按计划的「上次」填入每个动作，保存后可展开删掉没做的 */
  onSave() {
    const x = this.ui.sheet;
    if (!x) return;
    const d = getState().plan[x.t], id = `new-${Date.now().toString(36)}`;
    const item = { id, d: x.d, t: d.day, vol: 0, ex: d.ex.map(e => [e.name, `${e.last[0] || '自重'} × ${e.last[1].join('·') || e.lo}`] as [string, string]) };
    this.ui.sheet = null;
    setState(s => ({ sess: [item, ...s.sess] }));
  }
});
