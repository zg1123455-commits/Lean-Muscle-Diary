// 训练：一次只看一个动作（也可以切到列表看全部），记重量和次数、热身组、组间休息、加重建议、撤销；
// 练完显示「下次这样练」，可以让 AI 点评。
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { awardXp, notify, pickToday } from '../../store/actions';
import { records } from '../../store/records';
import { swapExercise } from '../../store/plan';
import type { AppState, WorkSet } from '../../store/state';
import { aiName, aiReady, askAi, needLogin, parseJson } from '../../services/ai';
import { goLogin } from '../../services/boot';
import { findIn } from '../../services/catalog';
import { DEFAULT_FEATURES, FEELS, TIPS, TIPS_DEF } from '../../utils/constants';
import { C, accentAlpha, textAlpha } from '../../utils/colors';
import { thisMonday } from '../../utils/date';
import { haptic, playCheer } from '../../utils/device';
import { oneDecimal, thousands, weightText } from '../../utils/format';
import { PROG_SYS, SWAP_SYS, SYS } from '../../utils/prompts';
import { setSheet } from '../../utils/tab-bar';
import { currentInput, currentPlan, e1rm, healthNote, isRequired, kcalOf, nextTarget, painOf, restSec, setsOf, swapAlternatives, warmupSets } from '../../utils/training';
import { equipNote, nextWeight, prevWeight, snapWeight } from '../../utils/equipment';

const SHEETS = ['exSheet.show', 'swap', 'glossary', 'pad.show'];

/** 页面内状态（不需要保存） */
interface TrainUi {
  /** 正在调整的重量 / 次数（null = 沿用上一组或今天目标） */
  wW: number | null;
  wR: number | null;
  view: 'focus' | 'list';
  listOpen: boolean;
  menuOpen: boolean;
  tipOpen: boolean;
  whyOpen: boolean;
  /** 刚记完一组：问「刚才这组？」 */
  feelAsk: boolean;
  finKcal: boolean;
  progBusy: boolean;
  aiBusy: boolean;
  /** 替代动作的 AI 结果 */
  swapAi: { for: string; busy?: boolean; err?: string; list?: { n: string; w: number; r: number; nt: string; why: string }[] } | null;
}

let undoTimer: number | null = null;

function restView(s: AppState) {
  if (!s.wRest) return { on: false, txt: '', pct: 0, fg: '' };
  const rem = Math.max(0, Math.ceil((s.wRest.end - Date.now()) / 1000));
  return { on: true, txt: rem ? `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}` : '可以开始了', pct: Math.round(rem / s.wRest.total * 1000) / 10, fg: rem ? C.text : C.accent300 };
}

function buildView(s: AppState, ui: TrainUi) {
  const name = aiName(s), plan = currentPlan(s), ex = plan.ex, c = currentInput(s, ui.wW, ui.wR, name), e = c.e;
  const pz = painOf(s, e.name), nE = setsOf(s, e, name), dn = c.sets.length, all = dn >= nE, last = s.wEx === ex.length - 1, req = isRequired(e);
  const tot = ex.reduce((a, x) => a + setsOf(s, x, name), 0);

  // 热身组
  const wuKey = `${s.dayIdx}-${s.wEx}`, wuDone = s.wu[wuKey] || [], wuList = pz ? [] : warmupSets(e, c.t.w || 0);
  const wuPending = !s.wFin && wuList.length > 0 && !c.sets.length && wuDone.length < wuList.length && !s.wuSkip[wuKey], wuNext = wuList[wuDone.length];

  // 动作列表（下拉）
  const tabs = ex.map((x, i) => {
    const n = (s.wSets[i] || []).length, on = i === s.wEx, nn = setsOf(s, x, name), d = n >= nn;
    return { i, name: x.name, cnt: (isRequired(x) ? '必练 · ' : '选练 · ') + (painOf(s, x.name) ? '暂停' : d ? '✓' : `${n}/${nn}`), fg: on ? C.accent100 : d ? C.n500 : C.n300, cntFg: d ? C.accent300 : C.n500 };
  });

  // 加重建议
  const P = c.t.P, rejected = !!(s.rej || {})[e.name], lastSet = c.sets[c.sets.length - 1];
  const feelAsk = ui.feelAsk && !!lastSet && !pz;
  const [lw, lr] = e.last, hasLast = s.coldN !== 0 && lr.length > 0, up = hasLast && lw ? (c.t.w - lw) : 0;

  // 每组的完成情况
  const chips = Array.from({ length: Math.max(nE, dn) }, (_, i) => {
    const d = c.sets[i], cur = i === dn && !pz && !wuPending;
    if (d) return { i, done: true, l: weightText(d.w) + ' × ' + d.r };
    return { i, done: false, l: cur ? '这一组' : '第 ' + (i + 1) + ' 组', bs: cur ? 'solid' : 'dashed', bd: cur ? C.accent : C.n700, fg: cur ? C.accent200 : C.n500 };
  });

  // 列表视图
  const list = ex.map((x, i) => {
    const sets = s.wSets[i] || [], n = setsOf(s, x, name), cur = i === s.wEx, xp = painOf(s, x.name), rq = isRequired(x), rows = [];
    for (let j = 0; j < Math.max(n, sets.length); j++) {
      const d = sets[j], act = cur && j === sets.length && !xp;
      rows.push({
        no: j + 1, prev: x.last[1][j] != null ? weightText(x.last[0]) + '×' + x.last[1][j] : '—', v: d ? weightText(d.w) + ' × ' + d.r : act ? weightText(c.w) + ' × ' + c.r : '',
        mark: d ? '✓' : '', fg: d ? C.text : C.accent200, bg: act ? accentAlpha(12) : 'transparent', mbd: d ? C.accent : C.n600, mbg: d ? C.accent : 'transparent'
      });
    }
    return {
      i, name: x.name, sub: xp ? '今天暂停' : n + ' 组 · 每组 ' + x.lo + '–' + x.hi + ' 下', req: rq ? '必练' : '选练',
      reqBd: rq ? C.accent : C.n600, reqBg: rq ? accentAlpha(14) : 'transparent', reqFg: rq ? C.accent200 : C.n300,
      cnt: Math.min(sets.length, n) + ' / ' + n, bd: cur ? C.accent : 'transparent', rows, open: cur,
      nameFg: sets.length >= n || xp ? C.n500 : C.text, mark: sets.length >= n ? '✓' : xp ? '–' : String(i + 1), markFg: sets.length >= n ? C.accent300 : C.n500,
      brief: xp ? '今天暂停' : sets.length >= n ? sets.map(d => d.r).join(' / ') + ' 下 · ' + weightText(sets[0].w) : sets.length ? '做了 ' + sets.length + ' / ' + n + ' 组' : n + ' 组 · ' + (x.last[0] ? '上次 ' + weightText(x.last[0]) : x.lo + '–' + x.hi + ' 下')
    };
  });

  // 主按钮
  let primary: string, primaryAction: 'warmup' | 'set' | 'finish' | 'next';
  if (wuPending) { primary = `完成热身 ${wuDone.length + 1}`; primaryAction = 'warmup'; }
  else if (all || pz) { primary = last ? '完成训练' : `${pz ? '跳过，' : ''}下一个：${ex[s.wEx + 1].name}`; primaryAction = last ? 'finish' : 'next'; }
  else { primary = `完成第 ${dn + 1} 组`; primaryAction = 'set'; }

  // 练完：下次目标
  const vol = s.wSets.reduce((t, r) => t + r.reduce((u, x) => u + x.w * x.r, 0), 0), cnt = s.wSets.reduce((t, r) => t + r.length, 0), K = kcalOf(s);
  const next = ex.map((x, i) => {
    const st = (s.nxDec || {})[x.name], sets = s.wSets[i] || [];
    return {
      i, name: x.name, did: sets.map(y => `${weightText(y.w)}×${y.r}`).join(' · ') || (isRequired(x) ? '未做' : '选练 · 今天跳过'), nx: nextTarget(x, sets),
      canDec: sets.length > 0 && !st, done: !!st, stTxt: st === 'ok' ? '已采纳 · 下次训练自动预填' : '下次按这次的重量练，不加重', stFg: st === 'ok' ? C.accent300 : C.n400
    };
  });

  const rest = restView(s), undoOn = !!s.undo, info = findIn('exercise', e.name);
  return {
    navTitle: `${plan.day} · 训练中`,
    pos: `第 ${s.wEx + 1} / ${ex.length} 个动作`, posChev: ui.listOpen ? 'rotate(180deg)' : 'none', progPct: Math.round(ex.reduce((a, x, i) => a + Math.min((s.wSets[i] || []).length, setsOf(s, x, name)), 0) / tot * 100),
    listOpen: ui.listOpen, canChangeDay: s.plan.length > 1, tabs, switchText: ui.view === 'list' ? '回到单个动作' : '查看全部动作和组',
    fin: s.wFin, focus: ui.view === 'focus', list,
    name: e.name, menuOpen: ui.menuOpen, menuBg: ui.menuOpen ? textAlpha(8) : 'transparent',
    menu: [
      ...(!s.wFin && !all && !req && !pz ? [{ k: 'skip', l: '跳过这个动作', sub: '选练' }] : []),
      { k: 'tip', l: '动作要点和示意图', sub: '' }, { k: 'swap', l: '换一个动作', sub: '器械被占时' }, { k: 'edit', l: '调整组数和次数', sub: `${e.lo}–${e.hi} 下 × ${e.n} 组` },
      { k: 'add', l: '加一个动作', sub: '' }, { k: 'gloss', l: '常见说法', sub: '组、次、力竭…' }
    ],
    chips,
    tipOpen: ui.tipOpen, tipImage: (info && info.images[0]) || tipImages()[e.name] || '', tipCode: info ? info.code : '',
    tips: (info && info.tips.length ? info.tips : TIPS[e.name] || TIPS_DEF).map((t, i) => ({ n: i + 1, t })),
    // 热身
    wuPending, wuHead: wuNext ? `热身 ${Math.min(wuDone.length + 1, wuList.length)} / ${wuList.length}${wuNext[2] ? ' · 空杆' : ''} · 不计入成绩` : '',
    wuNow: wuNext ? `${wuNext[2] ? '20 kg' : oneDecimal(wuNext[0]) + ' kg'} × ${wuNext[1]}` : '',
    wuBars: wuList.map((_, i) => ({ i, bar: i < wuDone.length ? C.accent : i === wuDone.length ? C.accent700 : C.n800 })),
    // 重量和次数
    notPaused: !pz && !wuPending, paused: !!pz,
    pauseText: pz && s.game.painLvl === 2 ? '你标记了剧痛或麻木，今天的训练全部暂停。请先就医，确认没有问题后再练。' : pz ? `你标记了${pz}不适，这个动作今天暂停。可以在首页取消标记。疼痛持续或加重请就医。` : '',
    w: oneDecimal(c.w), r: c.r, range: e.lo + '–' + e.hi,
    upOn: Math.abs(up) > 0.01 && Math.abs(c.w - c.t.w) < 0.01, up: (up > 0 ? '↑ ' : '↓ ') + oneDecimal(Math.abs(up)),
    hint: hasLast ? '上次 ' + weightText(lw) + (lw ? ' kg' : '') + ' × ' + (lr.every(r => r === lr[0]) ? lr[0] : lr.join('/')) : '第一次做，先用轻重量',
    whyText: ui.whyOpen ? '收起' : '为什么 ›',
    progOn: ui.whyOpen && !!P && !pz && !rejected,
    progOff: ui.whyOpen && (!P || (!!P && !pz && rejected)),
    progBy: ui.progBusy ? 'AI 正在判断…' : P ? P.by : '', progAskText: ui.progBusy ? '判断中…' : 'AI 重新判断', progWhy: P ? P.why : '',
    progOpts: P ? P.opts.map(o => { const on = o.k === c.t.k; return { k: o.k, l: o.l, sub: o.sub, tag: o.k === P.rec ? '推荐' : '', bd: on ? C.accent : C.divider, bg: on ? accentAlpha(10) : 'transparent', dot: on ? C.accent : 'transparent', fg: on ? C.accent100 : C.text }; }) : [],
    whyKicker: c.t.first ? '第一次 · 起始重量怎么定' : rejected ? '已按上次练 · 没采纳建议' : '为什么这样定', why: c.t.why,
    rejOn: !c.t.first && (rejected || (lr.length > 0 && (c.t.w !== lw || c.t.r !== Math.min(...lr)))), rejText: rejected ? '恢复建议' : '不采纳，按上次',
    failOn: !!lastSet && lastSet.f === FEELS[2] && !feelAsk && !pz && !wuPending,
    rirOn: !s.rirSeen && !wuPending,
    // 底部
    undoOn: undoOn && !rest.on, undoText: s.undo ? s.undo.l : '',
    restOn: rest.on, restText: rest.txt, restPct: rest.pct, restFg: rest.fg,
    feelAsk, feels: FEELS.map((l, i) => ({ i, l })),
    extra: all, primary, primaryAction,
    // 练完
    sum: `${cnt} 组 · 容量 ${thousands(Math.round(vol))} kg`, kcal: String(K.kcal), finKcal: ui.finKcal, finKcalText: ui.finKcal ? '收起' : '怎么算 ›',
    kcalHow: `力量训练按 MET 5 估算：5 × 体重 ${oneDecimal(K.bw)} kg × 约 ${K.min} 分钟（${K.n} 组 + 组间休息 + 热身）。误差约 ±20%，戴手环更准。`,
    fAi: ({ ...DEFAULT_FEATURES, ...s.feat, ...s.remoteFeat } as Record<string, boolean>).ai !== false,
    next, ai: s.wAI, askText: ui.aiBusy ? 'AI 分析中…' : s.wAI ? '重新点评' : 'AI 点评这次训练',
    iconText: C.text, iconAccent: C.accent
  };
}

/** 后台配置的动作示意图（启动配置 tipImages：动作名 → 图片地址） */
function tipImages(): Record<string, string> {
  try { return (wx.getStorageSync('fit-boot') || {}).tipImages || {}; } catch (e) { return {}; }
}

Page(storePage({
  data: {
    pad: { show: false, key: '', label: '', unit: '', value: null as number | null, decimal: true },
    navTitle: '', exSheet: { show: false, di: 0, ei: -1 }, swap: false, glossary: false, sw: {} as Record<string, any>,
    tabs: [], chips: [], list: [], menu: [], tips: [], wuBars: [], progOpts: [], next: [], feels: []
  } as Record<string, any>,
  /** 页面内状态（在 onLoad 里初始化） */
  ui: null as any,
  timer: 0 as number,

  onLoad() {
    this.ui = { wW: null, wR: null, view: 'focus', listOpen: false, menuOpen: false, tipOpen: false, whyOpen: false, feelAsk: false, finKcal: false, progBusy: false, aiBusy: false, swapAi: null };
  },
  onShow() {
    // 组间休息倒计时：页面可见时每 0.5 秒刷新
    this.timer = setInterval(() => { if (getState().wRest) this.render(); }, 500) as unknown as number;
  },
  onHide() { clearInterval(this.timer); },
  onUnload() { clearInterval(this.timer); },

  render() {
    update(this as any, buildView(getState(), this.ui));
    if (this.data.swap) this.renderSwap();
  },
  setUi(patch: Partial<TrainUi>) { Object.assign(this.ui, patch); this.render(); },
  /** 换动作后重量次数回到建议值 */
  resetInput(extra: Partial<TrainUi> = {}) { this.setUi({ wW: null, wR: null, ...extra }); },

  // ── 顶部：动作列表、视图切换
  onToggleList() { this.setUi({ listOpen: !this.ui.listOpen }); },
  onPickExercise(e: WechatMiniprogram.TouchEvent) {
    haptic('faint');
    setState({ wEx: Number(e.currentTarget.dataset.i), wFin: false });
    this.resetInput({ listOpen: false, feelAsk: false });
  },
  onSwitchView() { this.setUi({ view: this.ui.view === 'list' ? 'focus' : 'list', listOpen: false }); },
  /** 今天改练另一个训练日：只对今天有效；已经记了组（还没练完）时先确认 */
  onChangeDay() {
    const s = getState(), cur = s.dayIdx, done = s.wFin ? 0 : s.wSets.reduce((a, x) => a + x.length, 0);
    this.setUi({ listOpen: false });
    wx.showActionSheet({
      itemList: s.plan.map((d, i) => (i === cur ? `${d.day}（现在）` : `${d.day} · ${d.sub || d.ex.map(e => e.name).slice(0, 3).join('、')}`)),
      success: r => {
        const i = r.tapIndex;
        if (i === cur) return;
        const go = () => { pickToday(i); haptic('soft'); this.resetInput({ listOpen: false, feelAsk: false }); notify(`今天改练${s.plan[i].day}`, '只改今天，每周安排不变'); };
        if (!done) { go(); return; }
        wx.showModal({ title: `改练${s.plan[i].day}？`, content: `今天已经记的 ${done} 组还没练完，改练后会清空。`, confirmText: '改练', success: m => { if (m.confirm) go(); } });
      }
    });
  },

  // ── 更多菜单
  onToggleMenu() { this.setUi({ menuOpen: !this.ui.menuOpen }); },
  onMenu(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as string, s = getState();
    this.setUi({ menuOpen: false });
    if (k === 'skip') this.goNext();
    if (k === 'tip') this.setUi({ tipOpen: true });
    if (k === 'swap') this.openSwap();
    if (k === 'edit') setSheet(this, { exSheet: { show: true, di: s.dayIdx, ei: s.wEx } }, SHEETS);
    if (k === 'add') setSheet(this, { exSheet: { show: true, di: s.dayIdx, ei: -1 } }, SHEETS);
    if (k === 'gloss') setSheet(this, { glossary: true }, SHEETS);
  },
  onCloseTip() { this.setUi({ tipOpen: false }); },
  onTipMore(e: WechatMiniprogram.TouchEvent) { wx.navigateTo({ url: `/pages/exercise/index?code=${e.currentTarget.dataset.code}` }); },
  onExSheetClose() { setSheet(this, { 'exSheet.show': false }, SHEETS); },
  onExSheetChange() { this.resetInput(); },
  onGlossaryClose() { setSheet(this, { glossary: false }, SHEETS); },

  // ── 已记录的组：点一下删除（可撤销）
  onDeleteSet(e: WechatMiniprogram.TouchEvent) {
    const i = Number(e.currentTarget.dataset.i), x = getState().wSets[getState().wEx][i];
    haptic('soft');
    this.armUndo(`已删除第 ${i + 1} 组 · ${weightText(x.w)}${x.w ? ' kg' : ''} × ${x.r}`, false);
    setState(s => ({ wSets: s.wSets.map((r, k) => (k === s.wEx ? r.filter((_, j) => j !== i) : r)) }));
  },

  // ── 热身
  onSkipWarmup() {
    haptic('soft');
    const s = getState();
    setState({ wuSkip: { ...s.wuSkip, [`${s.dayIdx}-${s.wEx}`]: true } });
  },

  // ── 重量、次数
  onAdjust(e: WechatMiniprogram.TouchEvent) {
    const { f, d } = e.currentTarget.dataset, c = currentInput(getState(), this.ui.wW, this.ui.wR, aiName());
    haptic('faint');
    if (f === 'w') this.setUi({ wW: Number(d) > 0 ? nextWeight(c.e, c.w) : prevWeight(c.e, c.w) });
    else this.setUi({ wR: Math.max(1, c.r + Number(d)) });
  },
  onPadWeight() {
    const c = currentInput(getState(), this.ui.wW, this.ui.wR, aiName());
    setSheet(this, { pad: { show: true, key: 'w', label: '重量', unit: 'kg', value: c.w, decimal: true } }, SHEETS);
  },
  onPadReps() {
    const c = currentInput(getState(), this.ui.wW, this.ui.wR, aiName());
    setSheet(this, { pad: { show: true, key: 'r', label: '次数', unit: '下', value: c.r, decimal: false } }, SHEETS);
  },
  onPadConfirm(e: WechatMiniprogram.CustomEvent) {
    const v = e.detail.value;
    if (v != null) this.setUi(this.data.pad.key === 'w' ? { wW: v } : { wR: Math.max(1, Math.round(v)) });
    setSheet(this, { 'pad.show': false }, SHEETS);
  },
  onPadClose() { setSheet(this, { 'pad.show': false }, SHEETS); },

  // ── 加重建议
  onToggleWhy() { this.setUi({ whyOpen: !this.ui.whyOpen }); },
  onPickProg(e: WechatMiniprogram.TouchEvent) {
    const name = currentPlan(getState()).ex[getState().wEx].name;
    setState(s => ({ prog: { ...(s.prog || {}), [name]: e.currentTarget.dataset.k } }));
    this.resetInput();
  },
  onIgnoreProg() {
    const name = currentPlan(getState()).ex[getState().wEx].name;
    setState(s => ({ rej: { ...(s.rej || {}), [name]: true } }));
    this.resetInput({ whyOpen: false });
  },
  onToggleReject() {
    const name = currentPlan(getState()).ex[getState().wEx].name;
    setState(s => ({ rej: { ...(s.rej || {}), [name]: !(s.rej || {})[name] } }));
    this.resetInput();
  },
  async onAskProg() {
    const s = getState(), c = currentInput(s, this.ui.wW, this.ui.wR, aiName()), e = c.e, P = c.t.P;
    if (!P || this.ui.progBusy) return;
    if (needLogin(s)) { goLogin(); return; }
    const [w, r] = e.last, B = s.body, q = s.qc || {}, hh = records.hist[e.name];
    this.setUi({ progBusy: true });
    try {
      const t = await askAi({
        scene: 'progression', system: PROG_SYS, messages: [{
          role: 'user',
          content: `动作：${e.name}（${e.big ? '大动作' : '小动作'}，${e.lo}–${e.hi} 下 × ${e.n} 组；器械：${equipNote(e, w)}）\n上次：${w ? w + ' kg' : '自重'} × ${r.join('/')}\n${hh ? '近几次最大重量：' + hh.map(x => `${x[0]} ${x[1]}kg×${x[2]}`).join('，') + '\n' : ''}昨晚睡眠：${B.sleep ?? '未记录'} 小时；今天精神：${['很累', '一般', '好'][q.energy as number] || '未记录'}；不适：${s.game.pain.join('、') || '无'}${healthNote(s)}\n可选项：\n${P.opts.map(o => `${o.k}: ${o.l}`).join('\n')}`
        }]
      });
      const j = parseJson<{ rec: string; why: string }>(t);
      if (!P.opts.some(o => o.k === j.rec)) throw new Error('bad');
      setState(st => ({ progAI: { ...(st.progAI || {}), [e.name]: { rec: j.rec, why: String(j.why) } }, prog: { ...(st.prog || {}), [e.name]: j.rec } }));
      this.resetInput({ progBusy: false });
    } catch (err) {
      this.setUi({ progBusy: false });
      notify('AI 暂时不可用', '先按本地规则');
    }
  },
  onRirOk() { setState({ rirSeen: true }); },

  // ── 主按钮
  onPrimary() {
    const a = this.data.primaryAction;
    if (a === 'warmup') this.doWarmup();
    else if (a === 'set') this.logSet();
    else if (a === 'next') this.goNext();
    else this.finish();
  },
  onExtraSet() { this.logSet(); },
  doWarmup() {
    const s = getState(), key = `${s.dayIdx}-${s.wEx}`, done = s.wu[key] || [], total = warmupSets(currentPlan(s).ex[s.wEx], currentInput(s, this.ui.wW, this.ui.wR, aiName()).t.w || 0).length;
    haptic('soft');
    setState({ wu: { ...s.wu, [key]: [...done, done.length] }, wRest: { end: Date.now() + 60000, total: 60 } });
    notify('热身 ✓', done.length + 1 >= total ? '热身完成，下一组是正式组' : `还有 ${total - done.length - 1} 组热身`);
  },
  /** 记一组：休息计时、可撤销；破纪录 +30 积分，否则 +10；记完问「刚才这组？」 */
  logSet() {
    const s = getState(), c = currentInput(s, this.ui.wW, this.ui.wR, aiName()), sec = restSec(c.e), i = c.sets.length, [lw, lr] = c.e.last;
    haptic('firm');
    this.armUndo(`已记录第 ${i + 1} 组 · ${weightText(c.w)}${c.w ? ' kg' : ''} × ${c.r}`, true);
    const pr = lr.length && (c.w > lw || (c.w === lw && lr[i] != null && c.r > lr[i]));
    const set: WorkSet = { w: c.w, r: c.r, f: '' };
    setState(st => ({ wSets: st.wSets.map((x, k) => (k === st.wEx ? [...x, set] : x)), wRest: sec ? { end: Date.now() + sec * 1000, total: sec } : null }));
    this.resetInput({ feelAsk: true });
    if (pr) {
      const prev = e1rm(lw, Math.max(...lr)), now = e1rm(c.w, c.r);
      awardXp(30, `纪录 · ${c.e.name} ${oneDecimal(c.w)}×${c.r} · 估算1RM ${oneDecimal(now)} kg${now > prev ? ` ↑${oneDecimal(now - prev)}` : ''}`);
    } else awardXp(10, `第 ${i + 1} 组 ✓`);
  },
  onFeel(e: WechatMiniprogram.TouchEvent) {
    const f = FEELS[Number(e.currentTarget.dataset.i)];
    haptic('faint');
    setState(s => ({ wSets: s.wSets.map((r, k) => (k === s.wEx ? r.map((x, j) => (j === r.length - 1 ? { ...x, f } : x)) : r)) }));
    this.setUi({ feelAsk: false });
  },
  onFeelSkip() { haptic('faint'); this.setUi({ feelAsk: false }); },
  goNext() {
    const s = getState(), last = s.wEx === currentPlan(s).ex.length - 1;
    if (last) { this.finish(); return; }
    haptic('soft');
    setState({ wEx: s.wEx + 1 });
    this.resetInput();
  },
  /** 完成训练：还有必练没做完时先跳过去；否则保存、放庆祝动画 */
  finish() {
    const s = getState(), name = aiName(s), ex = currentPlan(s).ex;
    const miss = ex.findIndex((e, k) => isRequired(e) && !painOf(s, e.name) && (s.wSets[k] || []).length < setsOf(s, e, name));
    if (miss >= 0) {
      haptic('soft');
      setState({ wEx: miss });
      this.resetInput();
      notify('还有必练', `${ex[miss].name} 还差 ${setsOf(s, ex[miss], name) - (s.wSets[miss] || []).length} 组`);
      return;
    }
    const cnt = s.wSets.reduce((t, r) => t + r.length, 0), vol = Math.round(s.wSets.reduce((t, r) => t + r.reduce((u, x) => u + x.w * x.r, 0), 0));
    const weekNo = records.weekCount(thisMonday()) + (records.workedOn(0) ? 0 : 1), K = kcalOf(s);
    setState({ wFin: true, wRest: null, wAI: '' });
    playCheer(true);
    awardXp(50, '', { title: '训练完成！', num: `${K.kcal}`, unit: 'kcal 已燃烧', sub: `${cnt} 组 · 容量 ${thousands(vol)} kg · 本周第 ${weekNo} / ${s.sched.days.length} 练` });
  },

  // ── 组间休息、撤销
  onRestAdd() { haptic('faint'); setState(s => (s.wRest ? { wRest: { ...s.wRest, end: Math.max(s.wRest.end, Date.now()) + 30000, total: s.wRest.total + 30, buzz: false } } : null)); },
  onRestSkip() { haptic('soft'); setState({ wRest: null }); },
  armUndo(l: string, rest: boolean) {
    const s = getState();
    setState({ undo: { id: Date.now(), l, rest, wSets: s.wSets, xp: s.game.xp } });
    if (undoTimer != null) clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undoTimer = null; setState({ undo: null }); }, 6000) as unknown as number;
  },
  onUndo() {
    const u = getState().undo;
    if (!u) return;
    haptic('soft');
    if (undoTimer != null) clearTimeout(undoTimer);
    setState(s => ({ wSets: u.wSets, game: { ...s.game, xp: u.xp }, wRest: u.rest ? null : s.wRest, undo: null, toast: null }));
    this.resetInput();
  },

  // ── 练完
  onToggleKcal() { this.setUi({ finKcal: !this.ui.finKcal }); },
  onNextDecide(e: WechatMiniprogram.TouchEvent) {
    const { name, v } = e.currentTarget.dataset;
    setState(s => ({ nxDec: { ...(s.nxDec || {}), [name]: v }, rej: { ...(s.rej || {}), [name]: v === 'no' } }));
  },
  onNextUndo(e: WechatMiniprogram.TouchEvent) {
    const name = e.currentTarget.dataset.name;
    setState(s => { const d = { ...(s.nxDec || {}) }; delete d[name]; return { nxDec: d }; });
  },
  async onAskAi() {
    if (this.ui.aiBusy) return;
    if (needLogin()) { goLogin(); return; }
    const s = getState(), ex = currentPlan(s).ex;
    const sum = ex.map((e, i) => { const sets = s.wSets[i] || [], w = sets.length ? Math.max(...sets.map(x => x.w)) : e.last[0]; return `${e.name}：${sets.map(x => `${x.w || '自重'}kg×${x.r}`).join('，') || '未做'}（上次 ${e.last[0]}kg×${e.last[1].join('/')}，目标 ${e.lo}–${e.hi} 下；${equipNote(e, w)}；本地规则建议：${nextTarget(e, sets)}）`; }).join('\n');
    this.setUi({ aiBusy: true });
    setState({ wAI: '' });
    try {
      const t = await askAi({ scene: 'workout_review', system: SYS, messages: [{ role: 'user', content: `今天${currentPlan(s).day}日训练：\n${sum}\n估算消耗约 ${kcalOf(s).kcal} kcal。请逐个动作告诉我下次怎么进步（每组留 1–2 下余力、不做到力竭）。加重只能按括号里该器械的最小一档加（比如 20 kg 哑铃下一档是 22.5 kg，没有 21 kg），不能编出不存在的重量；一档跳得大时先同重量加次数，做到上限再换。可以参考本地规则建议。最后一句说明练后该补多少蛋白质和碳水。不超过 150 字。` }] });
      setState({ wAI: t });
    } catch (e: any) {
      setState({ wAI: e.message + '。上面的「下次目标」是本地按渐进超负荷规则算的，不依赖 AI。' });
    }
    this.setUi({ aiBusy: false });
  },
  onHome() { wx.switchTab({ url: '/pages/home/index' }); },

  // ── 换动作（器械被占）
  openSwap() {
    setSheet(this, { swap: true }, SHEETS);
    const e = currentPlan(getState()).ex[getState().wEx], A = this.ui.swapAi;
    if (!(A && A.for === e.name && A.list)) this.onSwapAsk();
    else this.renderSwap();
  },
  onSwapClose() { setSheet(this, { swap: false }, SHEETS); },
  async onSwapAsk() {
    const s = getState(), e = currentPlan(s).ex[s.wEx], [w, r] = e.last, bw = s.body.weight || s.profile.weight || 65;
    if (needLogin(s)) { goLogin(); return; }
    if (!aiReady(s) || s.offline) { this.ui.swapAi = { for: e.name, err: s.offline ? '网络断开' : 'AI 未配置' }; this.renderSwap(); return; }
    this.ui.swapAi = { for: e.name, busy: true };
    this.renderSwap();
    try {
      const others = currentPlan(s).ex.map(x => x.name).filter(n => n !== e.name).join('、');
      const t = await askAi({ scene: 'swap', system: SWAP_SYS, messages: [{ role: 'user', content: `当前动作：${e.name}（${e.big ? '大动作' : '小动作'}，计划 ${e.lo}–${e.hi} 下 × ${e.n} 组）\n上次：${w ? w + ' kg' : '自重'} × ${r.length ? r.join('、') : '没有记录'}\n体重：${bw} kg\n今天计划里的其他动作：${others}` }] });
      const j = parseJson<any[]>(t, 'array');
      const list = j.filter(x => x && x.name).slice(0, 4).map(x => ({ n: String(x.name), w: snapWeight({ name: String(x.name) }, Math.max(0, Number(x.kg) || 0)), r: Math.max(1, Math.round(Number(x.reps) || e.lo)), nt: x.note && x.note !== '空' ? String(x.note) : '', why: String(x.why || '') }));
      if (!list.length) throw new Error('没有结果');
      this.ui.swapAi = { for: e.name, list };
    } catch (err) {
      await new Promise(z => setTimeout(z, 700));
      this.ui.swapAi = { for: e.name, err: '请求失败' };
    }
    this.renderSwap();
  },
  renderSwap() {
    const s = getState(), e = currentPlan(s).ex[s.wEx], A = this.ui.swapAi && this.ui.swapAi.for === e.name ? this.ui.swapAi : null, busy = !!(A && A.busy), lr = e.last[1];
    const list = A && A.list && A.list.length ? A.list : swapAlternatives(e, s.body.weight || s.profile.weight || 65);
    this.setData({
      sw: {
        busy,
        sub: `${e.name} 上次 ${e.last[0] ? oneDecimal(e.last[0]) + ' kg' : '自重'}${lr.length ? ' × ' + lr.join('·') : ''}。下面是同样练到${e.big ? '这个部位的大动作' : '这个部位'}、你现在能用的替代。`,
        by: busy ? 'AI 正在按你的动作和记录找替代、算重量…' : A && A.list ? `AI 推荐 · ${aiName(s)} · 重量按你上次的表现换算` : A && A.err ? `AI 没连上（${A.err}），先按本地规则估算` : '本地规则估算',
        canAsk: !busy && (aiReady(s) || needLogin(s)) && !s.offline,
        list: list.map((x: { n: string; w: number; r: number; nt: string; why: string }) => ({ n: x.n, w: x.w, label: x.w ? `${oneDecimal(x.w)} kg × ${x.r}${x.nt ? ' · ' + x.nt : ''}` : `${x.nt || '自重'} × ${x.r}`, why: x.why }))
      }
    });
  },
  onSwapPick(e: WechatMiniprogram.TouchEvent) {
    const { n, w } = e.currentTarget.dataset;
    swapExercise(n, Number(w));
    setSheet(this, { swap: false }, SHEETS);
    this.resetInput();
    notify('已换成', n);
  }
}));
