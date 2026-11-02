// 进步：两个分段
//   曲线与记录：本周小结、动作曲线（可编辑跟踪哪些动作）、最近训练、身体数据 / 个人纪录 / 身体照片 / 周期报告入口
//   AI 分析：选时间段 → 汇总 → 让 AI 写报告
// 练了不到 3 次时两个分段都显示新手版（还差什么）
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { records } from '../../store/records';
import type { AppState } from '../../store/state';
import { aiAfter, aiName, aiReady, askAi, isBuiltin, needLogin } from '../../services/ai';
import { goLogin } from '../../services/boot';
import { buildChart } from '../../utils/chart';
import { C, chipColors } from '../../utils/colors';
import { GOALS, REPORT_RANGES } from '../../utils/constants';
import { DAY_MS, daysBetween, fromIso, monthDay, toIso, today } from '../../utils/date';
import { oneDecimal, stripMarkdown, thousands } from '../../utils/format';
import { dailyTargets } from '../../utils/nutrition';
import { coldStart, prSummary, sessionWeeks, weekSummary } from '../../utils/progress';
import { SYS } from '../../utils/prompts';
import { setSheet } from '../../utils/tab-bar';
import { currentPlan, healthNote, isRequired, painOf } from '../../utils/training';
import { saveToAlbum } from '../../utils/device';
import { renderReport } from '../../utils/report-image';

const SHEETS = ['rSheet', 'cySheet'];
const NOTE = 'AI 只根据你自己的记录给建议，仅供参考，不能代替医生或持证教练。';

interface ProgressUi { seg: 'history' | 'report'; edit: boolean; sel: number | null; busy: boolean; err: string; sheet: { from: string; to: string } | null }

const signedKg = (v: number) => `${v >= 0 ? '+' : ''}${oneDecimal(Math.round(v * 10) / 10)}`;

/** 当前选中的报告区间：标题、日期说明、天数、起止日期 */
function rangeOf(s: AppState) {
  const end = today(), start = fromIso(records.reportStart());
  if (s.rRange === 'custom') {
    const a = fromIso(s.rFrom), b = fromIso(s.rTo), n = daysBetween(a, b) + 1;
    return { l: `${monthDay(a)} – ${monthDay(b)}`, title: '自定义区间报告', date: `${monthDay(a)} – ${monthDay(b)} · 共 ${n} 天`, days: n, from: s.rFrom, to: s.rTo };
  }
  const p = REPORT_RANGES.find(r => r[0] === s.rRange) || REPORT_RANGES[2];
  const n = p[2] || daysBetween(start, end) + 1, a = new Date(end.getTime() - (n - 1) * DAY_MS), early = a < start;
  return {
    l: p[1], title: `${p[1]}报告`, days: n, from: toIso(early ? start : a), to: toIso(end),
    date: n === 1 ? monthDay(end) : `${monthDay(early ? start : a)} – ${monthDay(end)}${early ? ` · 记录从 ${monthDay(start)}开始` : ''}`
  };
}

/** 今天的报告：按当天的训练、饮食、体重实时汇总 */
function todayLive(s: AppState) {
  const P = currentPlan(s), T = dailyTargets(s), done = s.wSets.reduce((a, x) => a + x.length, 0), all = P.ex.reduce((a, e) => a + e.n, 0);
  const pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), kS = s.meals.reduce((a, m) => a + (m.kcal || 0), 0), bw = s.body.weight;
  const did = P.ex.map((e, i) => [e, s.wSets[i] || []] as const).filter(x => x[1].length).map(([e, w]) => `${e.name} ${w.map(x => `${x.w ? oneDecimal(x.w) : '自重'}×${x.r}`).join(' · ')}`).join('；');
  const left = P.ex.filter((e, i) => isRequired(e) && !painOf(s, e.name) && (s.wSets[i] || []).length < e.n).map(e => e.name);
  const tr = s.wFin ? `今天${P.day}日已完成，共 ${done} 组。${did}。`
    : done ? `今天${P.day}日进行中，已做 ${done}/${all} 组。${did}。${left.length ? `\n还剩必练：${left.join('、')}。` : '必练都做完了。'}`
      : `今天${P.day}日还没开始，共 ${P.ex.length} 个动作 ${all} 组。`;
  const slots = s.meals.map(m => m.slot).filter((x, i, a) => a.indexOf(x) === i).join('、');
  const dt = s.meals.length
    ? `已记录${slots}，蛋白质 ${pS} / ${T.p} g，热量 ${thousands(kS)} / ${thousands(T.kcal)} kcal。${pS < T.p ? `还差 ${T.p - pS} g 蛋白质，约等于鸡胸肉 ${Math.round((T.p - pS) / 23 * 10) * 10} g。` : '蛋白质已经够了。'}`
    : '今天还没有记录饮食。';
  return {
    stats: [{ l: '训练', v: s.wFin ? '已完成' : `${done}/${all} 组` }, { l: '蛋白质', v: `${pS} g` }, { l: '体重', v: bw != null ? `${oneDecimal(bw)} kg` : '未记录' }],
    secs: [['训练', tr], ['饮食', dt], ['身体', bw != null ? `今天体重 ${oneDecimal(bw)} kg。` : '今天还没称体重。']] as [string, string][]
  };
}

/** 交给 AI 的数据：只包含所选时间段 */
function reportPrompt(s: AppState, r: ReturnType<typeof rangeOf>): string {
  const T = dailyTargets(s), inRange = (d: string) => d >= r.from && d <= r.to, g = GOALS.find(x => x[0] === s.profile.goal) || GOALS[0];
  const ws = records.body.filter(b => inRange(b.date) && b.weight != null).map(b => `${b.date.slice(5)} ${b.weight}`);
  const lifts = records.workouts.filter(w => inRange(w.date)).reverse().map(w => `${w.date.slice(5)} ${w.dayName}：${w.exercises.filter(e => e.sets.length).map(e => `${e.name} ${e.sets.map(x => `${x.w || '自重'}×${x.r}`).join(',')}`).join('；')}`);
  const days: Record<string, { p: number; k: number }> = {};
  records.meals.filter(m => inRange(m.date)).forEach(m => { const d = days[m.date] || (days[m.date] = { p: 0, k: 0 }); d.p += m.protein || 0; d.k += m.kcal || 0; });
  const sleep = records.body.filter(b => inRange(b.date) && b.sleep != null).map(b => `${b.date.slice(5)} ${b.sleep}h`);
  return [
    `目标：${g[1]}；${s.profile.sex} ${s.profile.height}cm ${s.profile.weight}kg；蛋白质目标 ${T.p}g，热量目标 ${T.kcal}kcal。`,
    `体重：${ws.join('，') || '没有记录'}`,
    `训练：\n${lifts.join('\n') || '没有记录'}`,
    `饮食（每天蛋白质 / 热量）：${Object.entries(days).map(([d, v]) => `${d.slice(5)} ${v.p}g/${v.k}kcal`).join('，') || '没有记录'}`,
    `睡眠：${sleep.join('，') || '没有记录'}${healthNote(s)}`,
    `\n分析范围：${r.date}（只看这个时间段的数据）。写一份报告，严格分四段，每段以【训练】【饮食】【身体】【下周建议】开头。下周建议用 1. 2. 3. 编号，每条具体到重量/克数。`
  ].join('\n');
}

function buildView(s: AppState, ui: ProgressUi) {
  const F = { ...s.feat, ...s.remoteFeat }, segOn = F.report !== false, seg = segOn ? ui.seg : 'history', cold = s.coldN != null;
  const v: Record<string, unknown> = {
    segOn, isHistory: seg === 'history' && !cold, isReport: seg === 'report' && !cold, isHistoryCold: seg === 'history' && cold, isReportCold: seg === 'report' && cold,
    seg: [['history', '曲线与记录'], ['report', 'AI 分析']].map(([k, l]) => ({ k, l, bg: seg === k ? 'rgba(174,245,18,0.18)' : 'transparent', fg: seg === k ? C.accent200 : C.n400 }))
  };
  if (cold) {
    const c = coldStart(s);
    Object.assign(v, { coldK: c.k, coldSteps: c.steps, coldBars: c.bars, coldWill: c.will, coldBtn: c.btn });
    return v;
  }
  if (seg === 'history') {
    const w = weekSummary(s), tracked = s.hxTracked, has = !!records.hist[s.hEx] && tracked.includes(s.hEx);
    const hd = records.hist[s.hEx] || [];
    const ec = buildChart(hd.map(([lbl, wt, r]) => ({ d: parseLbl(lbl), lbl, v: wt + r * 0.01, w: wt, r })), s.hxRg || 'm3', ui.sel,
      r => `${oneDecimal(r.w || 0)} kg × ${r.r}`,
      (a, b) => ((a.w || 0) > (b.w || 0) ? `+${oneDecimal((a.w || 0) - (b.w || 0))} kg` : (a.w || 0) < (b.w || 0) ? `−${oneDecimal((b.w || 0) - (a.w || 0))} kg` : (a.r || 0) > (b.r || 0) ? `+${(a.r || 0) - (b.r || 0)} 下` : (a.r || 0) < (b.r || 0) ? `−${(b.r || 0) - (a.r || 0)} 下` : '持平'));
    const bc = buildChart(records.bodyWeights, s.bwRg || 'm1', null, r => `${oneDecimal(r.v)} kg`);
    const recent = sessionWeeks(s).reduce((q, g) => q.concat(g.items), [] as ReturnType<typeof sessionWeeks>[number]['items']).slice(0, 3);
    Object.assign(v, {
      hwDone: w.done, hwGoal: w.goal, hwStats: w.stats,
      editTxt: ui.edit ? '完成' : '编辑', edit: ui.edit,
      chips: tracked.map(k => ({ l: k, bd: s.hEx === k ? C.accent : C.divider, fg: s.hEx === k ? C.accent200 : C.n400 })),
      addable: [...new Set(s.plan.flatMap(d => d.ex.map(e => e.name)))].filter(n => !tracked.includes(n)),
      curve: has, noTxt: tracked.length ? `${s.hEx} 还不够 2 次记录，练两次后出曲线` : '没有跟踪的动作，点「编辑」添加',
      rgs: ([['m1', '近 30 天'], ['m3', '近 90 天'], ['all', '全部']] as [string, string][]).map(([k, l]) => ({ k, l, ...chipColors((s.hxRg || 'm3') === k, C.n400) })),
      now: has ? `${oneDecimal(ec.last.w || 0)} kg × ${ec.last.r}` : '', gain: has ? `${ec.span} 天 ${signedKg((ec.last.w || 0) - (ec.first.w || 0))} kg` : '',
      info: `${ec.info} · ${ec.n} 次训练 · 点曲线看每次重量`, chart: has ? ec : null,
      recent,
      links: ([
        ['body', '身体数据', bc.n ? `${oneDecimal(bc.last.v)} kg · ${bc.span} 天 ${signedKg(bc.last.v - bc.first.v)} kg` : '还没有体重记录', true],
        ['pr', '个人纪录', prSummary(s), F.pr !== false],
        ['photo', '身体照片', `${records.photoRows.length} 次 · 选任意两天对比`, true],
        ['cycle', '周期报告', records.cycle.curSub, F.cycle !== false]
      ] as [string, string, string, boolean][]).filter(x => x[3]).map(([k, l, val]) => ({ k, l, v: val }))
    });
  } else {
    const r = rangeOf(s), live = s.rRange === 'd1' ? todayLive(s) : null, sum = records.summarize(r.from, r.to, r.days), rep = s.report;
    const ready = aiReady(s), rs = ui.sheet, rsDays = rs ? daysBetween(fromIso(rs.from), fromIso(rs.to)) + 1 : 0;
    Object.assign(v, {
      rTitle: r.title, rDate: r.date,
      rSrc: rep ? `${aiName(s)} · 刚刚生成` : `按${live ? '今天' : '这段时间'}的记录汇总 · ${ready ? '点下方按钮让 AI 给建议' : `${aiAfter(s)}可给建议`}`,
      rRanges: REPORT_RANGES.map(([k, l]) => ({ k, l, ...chipColors(s.rRange === k, C.n400) })),
      rCustom: s.rRange === 'custom' ? r.l : '自定义', ...customRangeChip(s.rRange === 'custom'),
      rStats: live ? live.stats : ['训练', '日均蛋白质', r.days === 1 ? '体重' : '体重变化'].map((l, i) => ({ l, v: sum[0][i] })),
      rSecs: (rep || (live ? live.secs : sum[1])).map(([h, t]) => ({ h, t })),
      rErr: ui.err,
      rBtn: ready ? (ui.busy ? '分析中…' : `分析${r.l}的数据`) : needLogin(s) ? '登录后让 AI 分析' : isBuiltin(s) ? '今天的免费次数用完了' : '先配置 AI 接口',
      // 自定义区间弹层
      rsFrom: rs ? rs.from : '', rsTo: rs ? rs.to : '', rMin: records.reportStart(), rMax: toIso(today()),
      rsFromTxt: rs ? rs.from.replace(/-/g, '/') : '', rsToTxt: rs ? rs.to.replace(/-/g, '/') : '',
      rsInfo: rsDays > 0 ? `${monthDay(fromIso(rs!.from))} – ${monthDay(fromIso(rs!.to))} · 共 ${rsDays} 天` : '开始日期要早于结束日期',
      rsQuick: records.quickRanges().map(([l, a, b], i) => ({ i, l, ...chipColors(!!rs && rs.from === a && rs.to === b, C.n400) }))
    });
  }
  return v;
}

/** 「自定义」芯片的配色 */
const customRangeChip = (on: boolean) => { const c = chipColors(on, C.n400); return { rcbd: c.bd, rcfg: c.fg, rcbg: c.bg }; };

/** 'M/D' → 日期（动作历史的标签） */
function parseLbl(lbl: string): Date {
  const [m, d] = lbl.split('/').map(Number), t = today();
  const x = new Date(t.getFullYear(), m - 1, d);
  return x.getTime() > t.getTime() + DAY_MS ? new Date(t.getFullYear() - 1, m - 1, d) : x;
}

Page(storePage({
  data: { rSheet: false, cySheet: false, seg: [], chips: [], recent: [], links: [], rRanges: [], rStats: [], rSecs: [], coldSteps: [], coldBars: [], coldWill: [], rcfg: C.n400, rSaving: false } as Record<string, any>,
  ui: null as unknown as ProgressUi,

  onLoad(q: Record<string, string>) {
    this.ui = { seg: q.seg === 'report' ? 'report' : 'history', edit: false, sel: null, busy: false, err: '', sheet: null };
  },
  render() { update(this as any, buildView(getState(), this.ui)); },

  onSeg(e: WechatMiniprogram.TouchEvent) { this.ui.seg = e.currentTarget.dataset.k; this.render(); },
  onColdGo() { wx.switchTab({ url: '/pages/train/index' }); },

  // ── 动作曲线
  onToggleEdit() { this.ui.edit = !this.ui.edit; this.render(); },
  onChip(e: WechatMiniprogram.TouchEvent) { this.ui.sel = null; setState({ hEx: e.currentTarget.dataset.l }); },
  onUntrack(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.l;
    setState(s => { const t = s.hxTracked.filter(x => x !== k); return { hxTracked: t, hEx: s.hEx === k ? (t[0] || '') : s.hEx }; });
  },
  onTrack(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.n;
    setState(s => ({ hxTracked: [...s.hxTracked, k], hEx: k }));
  },
  onRange(e: WechatMiniprogram.TouchEvent) { this.ui.sel = null; setState({ hxRg: e.currentTarget.dataset.k }); },
  onPick(e: WechatMiniprogram.CustomEvent) { const i = e.detail.i; this.ui.sel = this.ui.sel === i ? null : i; this.render(); },

  // ── 记录与入口
  onLog() { wx.navigateTo({ url: '/pages/workout-log/index' }); },
  onLink(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k;
    if (k === 'cycle') { setSheet(this, { cySheet: true }, SHEETS); return; }
    wx.navigateTo({ url: { body: '/pages/body-data/index', pr: '/pages/records/index', photo: '/pages/photo/index' }[k as 'body'] });
  },
  onCycleClose() { setSheet(this, { cySheet: false }, SHEETS); },

  // ── AI 分析
  onReportRange(e: WechatMiniprogram.TouchEvent) {
    this.ui.err = '';
    setState({ rRange: e.currentTarget.dataset.k, report: null });
  },
  onCustomOpen() {
    const s = getState();
    this.ui.sheet = { from: s.rFrom, to: s.rTo };
    this.render();
    setSheet(this, { rSheet: true }, SHEETS);
  },
  onSheetClose() { this.ui.sheet = null; setSheet(this, { rSheet: false }, SHEETS); },
  onQuickRange(e: WechatMiniprogram.TouchEvent) {
    const q = records.quickRanges()[Number(e.currentTarget.dataset.i)];
    this.ui.sheet = { from: q[1], to: q[2] };
    this.render();
  },
  onFrom(e: WechatMiniprogram.PickerChange) { if (this.ui.sheet && e.detail.value) { this.ui.sheet.from = String(e.detail.value); this.render(); } },
  onTo(e: WechatMiniprogram.PickerChange) { if (this.ui.sheet && e.detail.value) { this.ui.sheet.to = String(e.detail.value); this.render(); } },
  onApplyRange() {
    const rs = this.ui.sheet;
    if (!rs || rs.from > rs.to) return;
    this.ui.err = '';
    this.ui.sheet = null;
    setSheet(this, { rSheet: false }, SHEETS);
    setState({ rRange: 'custom', rFrom: rs.from, rTo: rs.to, report: null });
  },
  // 报告存为图片（相册仅写入）
  onSaveImage() {
    const d = this.data;
    if (d.rSaving || !d.rSecs.length) return;
    this.setData({ rSaving: true });
    const done = () => this.setData({ rSaving: false });
    wx.createSelectorQuery().select('#rShot').fields({ node: true, size: false } as any).exec(async res => {
      const canvas = res && res[0] && res[0].node;
      try {
        if (!canvas) throw new Error('canvas not ready');
        const path = await renderReport(canvas, { title: d.rTitle, date: d.rDate, stats: d.rStats, secs: d.rSecs, note: NOTE });
        if (await saveToAlbum(path)) wx.showToast({ title: '已保存到相册', icon: 'success' });
      } catch (e) {
        console.error('报告存图失败', e);
        wx.showToast({ title: '生成图片失败', icon: 'none' });
      }
      done();
    });
  },
  async onAnalyze() {
    const s = getState();
    if (needLogin(s)) { goLogin(); return; }
    if (!aiReady(s)) { if (!isBuiltin(s)) wx.navigateTo({ url: '/pages/ai-service/index' }); return; }
    if (this.ui.busy) return;
    this.ui.busy = true;
    this.ui.err = '';
    this.render();
    try {
      const t = await askAi({ scene: 'report', system: SYS, messages: [{ role: 'user', content: reportPrompt(s, rangeOf(s)) }] });
      const parts: [string, string][] = [];
      t.replace(/【([^】]+)】([\s\S]*?)(?=【|$)/g, (m, h, b) => { parts.push([h, stripMarkdown(b.trim())]); return m; });
      this.ui.busy = false;
      setState({ report: parts.length ? parts : [['分析', stripMarkdown(t)]] });
    } catch (e) {
      this.ui.busy = false;
      this.ui.err = (e as Error).message || '网络错误';
      this.render();
    }
  }
}));
