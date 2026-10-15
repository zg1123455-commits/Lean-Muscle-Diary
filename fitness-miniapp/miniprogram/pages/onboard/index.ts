// 首次引导（3 步）：目标 → 基本信息（算每日蛋白质和热量）→ 训练计划和训练日
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { note, setNumber, toggleTrainingDay, useRecommendedSchedule } from '../../store/actions';
import { GOAL_EFFECT, GOALS, PROFILE_FIELDS } from '../../utils/constants';
import { C, accentA } from '../../utils/colors';
import { f1, thousands } from '../../utils/format';
import { dailyTargets } from '../../utils/nutrition';
import { dayChips, planList } from '../../utils/view-helpers';
import type { AppState } from '../../store/state';

const MODES: [string, string, string][] = [['rec', '用推荐安排', '隔一天练一次 · 周一、三、五'], ['custom', '自己选哪几天', '选好的日子按 推 → 拉 → 腿 轮换']];

function buildView(s: AppState, open: Record<number, boolean>) {
  const step = s.obStep, p = s.profile, T = dailyTargets(s), custom = s.sched.mode === 'custom';
  return {
    step,
    bars: [0, 1, 2].map(i => ({ bg: i <= step ? C.accent : C.n800, sh: i <= step ? `0 0 8px ${accentA(50)}` : 'none' })),
    kicker: `${step + 1} / 3`,
    // 第 1 步：目标
    goals: GOALS.map(([k, l, d]) => {
      const on = p.goal === k;
      return { k, l, d, eff: GOAL_EFFECT[k], bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.text, bg: on ? accentA(10) : 'transparent' };
    }),
    // 第 2 步：基本信息
    sexes: ['男', '女'].map(x => ({ l: x, bd: p.sex === x ? C.accent : C.divider, fg: p.sex === x ? C.accent200 : C.text })),
    fields: Object.entries(PROFILE_FIELDS).map(([k, [l, u, d]]) => ({ k, l, u, d, v: (p as any)[k] == null ? '—' : f1((p as any)[k]) })),
    target: `每天蛋白质 ${T.p} g · 热量约 ${thousands(T.kcal)} kcal`,
    targetWhy: `蛋白质 = 体重的斤数（${f1(p.weight * 2)} 斤）；热量按「${T.g[1]}」${T.g[3] > 0 ? '小幅盈余' : T.g[3] < 0 ? '适度缺口' : '持平'}`,
    // 第 3 步：训练计划
    modes: MODES.filter(([k]) => k === (custom ? 'custom' : 'rec')).map(([k, l, d]) => ({ k, l, d, tag: k === 'rec' ? '推荐' : '', bd: C.accent, fg: C.accent200 })),
    altText: custom ? '改回推荐安排' : '想自己选哪几天练？',
    custom,
    days: dayChips(s),
    daysText: `每周 ${s.sched.days.length} 练`,
    plan: planList(s, open),
    btn: step < 2 ? '下一步' : '开始记录',
    arrowColor: C.n500
  };
}

Page({
  data: { pad: { show: false, key: '', label: '', unit: '', value: null as number | null, decimal: true }, glossary: false } as Record<string, any>,
  /** 页面内状态：展开的训练日、数字键盘、常见说法 */
  /** 页面内状态（在 onLoad 里初始化） */
  ui: null as any,

  onLoad() {
    this.ui = { open: {} };
    connect(this as any);
  },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },

  render() {
    update(this as any, buildView(getState(), this.ui.open));
  },

  onSkip() {
    setState({ onboarded: true });
    note('已用默认设置', '身高体重之后在「我的」里补');
    wx.switchTab({ url: '/pages/home/index' });
  },
  onPickGoal(e: WechatMiniprogram.TouchEvent) {
    setState(s => ({ profile: { ...s.profile, goal: e.currentTarget.dataset.k } }));
  },
  onPickSex(e: WechatMiniprogram.TouchEvent) {
    setState(s => ({ profile: { ...s.profile, sex: e.currentTarget.dataset.l } }));
  },
  onOpenField(e: WechatMiniprogram.TouchEvent) {
    const { k, l, u, d } = e.currentTarget.dataset;
    this.setData({ pad: { show: true, key: 'profile.' + k, label: l, unit: u, value: (getState().profile as any)[k], decimal: d > 0 } });
  },
  onPadConfirm(e: WechatMiniprogram.CustomEvent) {
    setNumber(this.data.pad.key, this.data.pad.label, e.detail.value);
    this.setData({ 'pad.show': false });
  },
  onPadClose() { this.setData({ 'pad.show': false }); },
  onHealth() { wx.navigateTo({ url: '/pages/health/index' }); },
  onPickMode(e: WechatMiniprogram.TouchEvent) {
    if (e.currentTarget.dataset.k === 'rec') useRecommendedSchedule();
    else setState(s => ({ sched: { ...s.sched, mode: 'custom' } }));
  },
  onAlt() {
    if (getState().sched.mode === 'custom') useRecommendedSchedule();
    else setState(s => ({ sched: { ...s.sched, mode: 'custom' } }));
  },
  onToggleDay(e: WechatMiniprogram.TouchEvent) { toggleTrainingDay(e.currentTarget.dataset.k); },
  onTogglePlan(e: WechatMiniprogram.TouchEvent) {
    const i = e.currentTarget.dataset.i;
    this.ui.open = { ...this.ui.open, [i]: !this.ui.open[i] };
    this.render();
  },
  onGlossary() { this.setData({ glossary: true }); },
  onGlossaryClose() { this.setData({ glossary: false }); },
  onPrev() { setState(s => ({ obStep: Math.max(0, s.obStep - 1) })); },
  onNext() {
    const step = getState().obStep;
    if (step < 2) { setState({ obStep: step + 1 }); return; }
    setState({ onboarded: true });
    wx.switchTab({ url: '/pages/home/index' });
  }
});
