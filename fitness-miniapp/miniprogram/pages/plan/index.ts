// 训练计划：上面是一周七天各练哪个训练日（点一天在底部面板里选，也能当场新建一个），下面是训练日卡片（默认收起，点开看动作、改组数次数、加动作）。
// 改名 / 说明 / 复制 / 删除和换模板都在页面自己的底部面板里完成，不用系统弹窗
import { getState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { notify, recommendedDays, setWeekday, useRecommendedSchedule } from '../../store/actions';
import { addDay, applyTemplate, copyDay, removeDay, renameDay } from '../../store/plan';
import { C } from '../../utils/colors';
import { DAY_NAME_MAX, MAX_PLAN_DAYS, TEMPLATES, WD } from '../../utils/constants';
import { haptic } from '../../utils/device';
import { exerciseRows, weekRows } from '../../utils/view-helpers';
import { planIndexOn } from '../../utils/training';

/** 默认也是推荐的模板 */
const DEFAULT_TPL = 'ppl';

/** 底部面板：tpl 换模板；wd 某天练什么；day 训练日改名 / 新建（di = -1 为新建，wd >= 0 时建好就排到那天） */
interface Sheet { kind: '' | 'tpl' | 'wd' | 'day'; wd: number; di: number; sel: string; name: string; sub: string; del: boolean }
const NO_SHEET: Sheet = { kind: '', wd: -1, di: -1, sel: '', name: '', sub: '', del: false };

/** 当前计划和哪个模板一样（按训练日名称比） */
const currentTpl = (): string => {
  const names = getState().plan.map(d => d.day).join('/');
  const t = TEMPLATES.find(x => x[3].map(d => d.day).join('/') === names);
  return t ? t[0] : '';
};
const preview = (names: string[]): string => names.slice(0, 3).join('、') + (names.length > 3 ? ` 等 ${names.length} 个` : '');

Page(storePage({
  data: { week: [], days: [], sheet: NO_SHEET, exSheet: { show: false, di: 0, ei: -1 } } as Record<string, any>,
  ui: null as unknown as { open: number; sheet: Sheet },

  onLoad() { this.ui = { open: getState().dayIdx, sheet: { ...NO_SHEET } }; },
  render() {
    const s = getState(), rec = recommendedDays(s.plan.length), week = weekRows(s), sh = this.ui.sheet, cur = currentTpl();
    update(this as any, {
      summary: `${s.plan.map(d => d.day).join(' / ')} · 每周练 ${s.sched.days.length} 次`,
      recOn: s.sched.mode !== 'rec',
      recTxt: `恢复推荐安排（${rec.map(d => WD[d].slice(1)).join('、')}）`,
      week: week.map(w => ({ ...w, short: w.l.slice(1), rest: w.v === '休息', v: w.v === '休息' ? '休' : w.v })),
      canAdd: s.plan.length < MAX_PLAN_DAYS,
      days: s.plan.map((d, i) => {
        const on = week.filter(w => planIndexOn(s.sched, s.plan.length, w.wd) === i).map(w => w.l.slice(1)), open = this.ui.open === i;
        return {
          i, day: d.day, sub: d.sub, open, chev: open ? 'rotate(90deg)' : 'none',
          when: on.length ? `每周${on.join('、')}练` : '还没排进一周', whenFg: on.length ? C.accent300 : C.n500,
          brief: `${d.ex.length} 个动作：${preview(d.ex.map(e => e.name))}`,
          list: open ? exerciseRows(d) : []
        };
      }),
      sheet: {
        ...sh,
        title: sh.kind === 'tpl' ? '换训练模板' : sh.kind === 'wd' ? `${WD[sh.wd]}练什么` : sh.di >= 0 ? `编辑「${s.plan[sh.di] ? s.plan[sh.di].day : ''}」` : sh.wd >= 0 ? `给${WD[sh.wd]}新建训练日` : '新建训练日',
        tpls: sh.kind !== 'tpl' ? [] : TEMPLATES.map(t => ({
          k: t[0], name: t[1], desc: t[2], days: t[3].map(d => d.day).join(' · '), rec: t[0] === DEFAULT_TPL, cur: t[0] === cur, on: sh.sel === t[0]
        })),
        canApply: sh.kind === 'tpl' && !!sh.sel && sh.sel !== cur,
        opts: sh.kind !== 'wd' ? [] : [
          ...s.plan.map((d, i) => ({ i, t: d.day, d: preview(d.ex.map(e => e.name)), on: planIndexOn(s.sched, s.plan.length, sh.wd) === i })),
          { i: -1, t: '休息', d: '这天不练', on: planIndexOn(s.sched, s.plan.length, sh.wd) < 0 }
        ],
        canNew: s.plan.length < MAX_PLAN_DAYS,
        nameMax: DAY_NAME_MAX,
        canCopy: s.plan.length < MAX_PLAN_DAYS,
        canDel: s.plan.length > 1
      }
    });
  },

  /** 训练日卡片展开 / 收起（同时只展开一个） */
  onToggle(e: WechatMiniprogram.TouchEvent) { const i = e.currentTarget.dataset.i as number; this.ui.open = this.ui.open === i ? -1 : i; this.render(); },
  onUseRec() { useRecommendedSchedule(); haptic('faint'); },

  // ── 底部面板
  openSheet(p: Partial<Sheet>) { this.ui.sheet = { ...NO_SHEET, ...p }; this.render(); },
  onSheetHide() { this.ui.sheet = { ...NO_SHEET }; this.render(); },
  onWeekday(e: WechatMiniprogram.TouchEvent) { this.openSheet({ kind: 'wd', wd: e.currentTarget.dataset.wd }); },
  onTemplate() { this.openSheet({ kind: 'tpl', sel: currentTpl() || DEFAULT_TPL }); },
  onDayEdit(e: WechatMiniprogram.TouchEvent) {
    const di = e.currentTarget.dataset.i as number, d = getState().plan[di];
    this.openSheet({ kind: 'day', di, name: d.day, sub: d.sub });
  },
  onAddDay() { this.openSheet({ kind: 'day' }); },

  /** 某天选训练日或休息：选完就关 */
  onPickWd(e: WechatMiniprogram.TouchEvent) {
    const idx = e.currentTarget.dataset.i as number;
    if (!setWeekday(this.ui.sheet.wd, idx)) { notify('至少留一天', '每周至少要有一个训练日'); return; }
    haptic('faint');
    this.onSheetHide();
  },
  /** 某天想练的不在列表里：当场新建一个训练日，建好就排到这天 */
  onNewForWd() { this.openSheet({ kind: 'day', wd: this.ui.sheet.wd }); },

  onPickTpl(e: WechatMiniprogram.TouchEvent) { this.ui.sheet.sel = e.currentTarget.dataset.k; this.render(); },
  onApplyTpl() {
    const t = TEMPLATES.find(x => x[0] === this.ui.sheet.sel);
    if (!t || this.ui.sheet.sel === currentTpl()) return;
    applyTemplate(t[0]);
    haptic('faint');
    this.ui.open = 0;
    this.onSheetHide();
    const s = getState();
    notify(`已换成「${t[1]}」`, `${s.plan.length} 个训练日，每周${s.sched.days.map(d => WD[d].slice(1)).join('、')}练`);
  },

  onName(e: WechatMiniprogram.Input) { this.ui.sheet.name = e.detail.value; },
  onSub(e: WechatMiniprogram.Input) { this.ui.sheet.sub = e.detail.value; },
  onSaveDay() {
    const sh = this.ui.sheet;
    if (!sh.name.trim()) { notify('名称不能空', '写一个名字，比如「手臂」'); return; }
    if (sh.di >= 0) { renameDay(sh.di, sh.name, sh.sub); this.onSheetHide(); return; }
    const di = addDay(sh.name);
    if (di < 0) { notify('训练日已满', `最多 ${MAX_PLAN_DAYS} 个训练日`); return; }
    if (sh.sub.trim()) renameDay(di, sh.name, sh.sub);
    if (sh.wd >= 0) setWeekday(sh.wd, di);
    this.ui.open = di;
    this.onSheetHide();
    notify('已添加', '先放了一个俯卧撑，点「+ 加动作」换成你要练的');
  },
  onCopyDay() {
    const di = this.ui.sheet.di;
    if (!copyDay(di)) { notify('训练日已满', `最多 ${MAX_PLAN_DAYS} 个训练日`); return; }
    this.ui.open = di + 1;
    this.onSheetHide();
    notify('已复制', '复制出的训练日还没排进一周，点上面的某一天选它');
  },
  /** 删除要点两次：第一次显示后果，第二次才删 */
  onDelDay() {
    const sh = this.ui.sheet;
    if (!sh.del) { sh.del = true; this.render(); return; }
    if (!removeDay(sh.di)) { notify('不能删除', '至少要留一个训练日'); return; }
    haptic('faint');
    this.ui.open = -1;
    this.onSheetHide();
  },

  onEdit(e: WechatMiniprogram.TouchEvent) { const { di, ei } = e.currentTarget.dataset; this.setData({ exSheet: { show: true, di, ei } }); },
  onAdd(e: WechatMiniprogram.TouchEvent) { this.setData({ exSheet: { show: true, di: e.currentTarget.dataset.di, ei: -1 } }); },
  onSheetClose() { this.setData({ 'exSheet.show': false }); },
  noop() {}
}));
