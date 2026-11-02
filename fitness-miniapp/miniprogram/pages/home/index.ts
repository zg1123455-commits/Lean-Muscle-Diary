// 首页「今天」：打卡、今天的训练和三环、蛋白质、本周训练、连续周数、今天状态、每周测量
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { notify, setGame, setNumber } from '../../store/actions';
import { applyStatusOption, statusRows } from '../../store/status';
import { records } from '../../store/records';
import type { AppState } from '../../store/state';
import { goLogin, shareCard } from '../../services/boot';
import { BODY_FIELDS, DEFAULT_FEATURES, isSimple, RING_COLORS, RING_TRACKS, WD } from '../../utils/constants';
import { checkinNow } from '../../store/checkin';
import { askCalendarOnce } from '../../services/calendar';
import { syncSteps } from '../../services/werun';
import { C } from '../../utils/colors';
import { checkinsThisWeek } from '../../utils/checkin';
import { homeDate, todayWeekday } from '../../utils/date';
import { photoEntries, shootPhoto } from '../../utils/photos';
import { oneDecimal, thousands } from '../../utils/format';
import { dailyTargets, mealTotals } from '../../utils/nutrition';
import { nextCardIn, normalize } from '../../utils/streak';
import { currentPlan, dayCalc, planIndexOn } from '../../utils/training';
import { setSheet } from '../../utils/tab-bar';
import { haptic } from '../../utils/device';

/** 本页的弹层（打开时隐藏底部导航） */
const SHEETS = ['checkin', 'pain', 'weeklySheet', 'bodyFat', 'pad.show'];

const WEEKLY_KEYS = ['bf', 'waist', 'chest', 'arm'];
/** 用户关掉过「未登录」提示 */
const LOGIN_TIP_OFF = 'fit-login-tip-off';

interface HomeUi { statusOpen: boolean; waterOpen: boolean; tipOff: boolean }

function buildView(s: AppState, ui: HomeUi) {
  const F = { ...DEFAULT_FEATURES, ...(s.feat || {}) }, d = currentPlan(s), info = dayCalc(s), T = dailyTargets(s);
  const done = s.wSets.reduce((a, x) => a + x.length, 0), all = d.ex.reduce((a, e) => a + e.n, 0), totals = mealTotals(s), steps = s.body.steps || 0, stepGoal = s.profile.stepGoal || 8000;
  const ck = s.ck || { done: false }, g = { ...s.game, ...normalize(s.game) };

  // 三环：训练组数、蛋白质（饮食记录开着时）、步数（快速记录开着时）
  const simple = isSimple(F);
  const ringData: [string, number, string, string][] = [
    ['训练', s.wFin ? 1 : done / all, `${done}/${all}`, '组'],
    ...(F.diet ? [['蛋白质', totals.p / T.p, `${totals.p}/${T.p}`, 'g'] as [string, number, string, string]] : []),
    ...(F.quick ? [['步数', steps / stepGoal, steps ? `${steps}/${stepGoal}` : '点我同步', steps ? '步' : ''] as [string, number, string, string]] : [])
  ];
  const rings = ringData.map(([l, p, v, u], i) => {
    const r = 54 - i * 13, c = 2 * Math.PI * r;
    return { l, v, u, r, c: c.toFixed(1), off: (c * (1 - Math.min(1, p))).toFixed(1), col: RING_COLORS[i], track: RING_TRACKS[i] };
  });

  // 本周训练：每天的状态（练过 ✓ / 今天 / 计划 / 没练 / 休息）
  const today = todayWeekday();
  let nDone = 0, nPlan = 0;
  const STYLE: Record<string, [string, string, string]> = {
    done: [C.accent, C.accent, C.onAccent], today: ['transparent', C.accent, C.accent200], plan: ['transparent', C.n600, C.n300],
    miss: ['transparent', C.n700, C.n500], rest: ['transparent', 'transparent', C.n600]
  };
  const week = [0, 1, 2, 3, 4, 5, 6].map(wd => {
    const di = wd === today && !info.rest ? info.idx : planIndexOn(s.sched, s.plan.length, wd), train = di >= 0, tag = train ? s.plan[di].day : '';
    const st = records.workedOn(wd - today) || (wd === today && s.wFin) ? 'done' : wd === today ? (train ? 'today' : 'rest') : wd < today ? (train ? 'miss' : 'rest') : (train ? 'plan' : 'rest');
    if (train) nPlan++;
    if (st === 'done') nDone++;
    const [bg, bd, fg] = STYLE[st];
    return { l: WD[wd].slice(1), lf: wd === today ? C.text : C.n500, bg, bd, fg, m: st === 'done' ? '✓' : st === 'miss' ? '–' : st === 'rest' ? '·' : tag };
  });

  // 休息周 / 减量提示
  const banner = g.adj < 1 ? { t: `${g.adjWhy}进行中`, b: `今天的建议重量是平时的 ${Math.round(g.adj * 100)}%。`, btns: [{ k: 'restore', l: '恢复正常重量', bd: C.accent, fg: C.accent }] }
    : g.paused ? { t: '休息周', b: '本周不影响连续周数，也不会发提醒。结束后第一次训练重量先降 20%。', btns: [{ k: 'endRest', l: '结束休息周', bd: C.accent, fg: C.accent }] } : null;

  const rows = statusRows(s, ui.waterOpen), pend = rows.filter(r => !r.done).map(r => r.l), cards = nextCardIn(g.weeks, g.cards);
  const missing = WEEKLY_KEYS.filter(k => (s.body as any)[k] == null);
  const photos = photoEntries().filter(x => x.photo).length;

  return {
    date: homeDate(),
    setup: !s.onboarded,
    loginTip: !s.user.logged && !ui.tipOff,
    ckCard: !ck.done,
    ckTitle: simple ? '今天打卡' : info.rest ? '休息日 · 记一下状态也算打卡' : '今天怎么样？',
    ckSub: simple ? `本周已打卡 ${checkinsThisWeek(s.ckDays)} 天 · 点一下就打卡，练完也会自动打卡` : `本周已打卡 ${checkinsThisWeek(s.ckDays)} 天 · 记一下状态，或练完自动打卡`,
    ckBtn: simple ? '打卡' : '去打卡',
    ckEdit: !simple,
    simple,
    ckDone: !!ck.done,
    ckDoneText: `今天已打卡 · 本周 ${checkinsThisWeek(s.ckDays)} 天`,
    banner,
    title: info.rest ? `今天休息 · 下次${WD[info.next as number]}练${d.day}` : `今天练${d.day}`,
    status: s.wFin ? '已完成' : done ? `进行中 ${done}/${all} 组` : '未开始',
    statusFg: s.wFin ? C.accent300 : C.n500,
    rings,
    sub: `${d.sub} · ${d.ex.length} 个动作 · ${all} 组`,
    btn: s.wFin ? '查看今天的训练' : done ? '继续训练' : info.rest ? `今天也想练 · 提前练${d.day}` : '开始训练',
    fDiet: F.diet, fGame: F.game, fQuick: F.quick, fChat: F.chat, fDiary: F.diary && !simple,
    protein: String(totals.p), proteinT: `/ ${T.p} g 蛋白质`, proteinPct: Math.min(100, Math.round(totals.p / T.p * 100)),
    weekText: `${nDone} / ${nPlan}`, week,
    streak: g.paused ? `休息周 · 不影响连续周数 · 保护卡 ${g.cards} 张` : `连续 ${g.weeks} 周按计划完成 · 保护卡 ${g.cards} 张` + (cards ? ` · 再 ${cards} 周送 1 张` : ''),
    statusProg: `${rows.filter(r => r.done).length} / ${rows.length}`,
    statusSum: pend.length ? '还没记：' + pend.slice(0, 3).join('、') + (pend.length > 3 ? ' 等' : '') : '今天都记好了',
    statusBtn: ui.statusOpen ? '收起' : '记录 ›',
    statusOpen: ui.statusOpen,
    rows,
    weeklyOn: !simple && missing.length > 0,
    weeklySub: '还差：' + missing.map(k => BODY_FIELDS[k][0]).join('、'),
    weekly: WEEKLY_KEYS.map(k => { const [l, u] = BODY_FIELDS[k], v = (s.body as any)[k]; return { k, l, u: v == null ? '' : u, v: v == null ? '记录' : oneDecimal(v), fg: v == null ? C.n500 : C.text }; }),
    photo: (s.supp.photo ? '本周已拍' : '本周还没拍') + ` · 共 ${photos} 张`,
    photoBtn: s.supp.photo ? '再拍' : '拍照',
    chatColor: C.accent200, cameraColor: C.accent200
  };
}

Page(storePage({
  data: {
    pad: { show: false, key: '', label: '', unit: '', value: null as number | null, decimal: true },
    checkin: false, pain: false, weeklySheet: false, bodyFat: false, rings: [], rows: [], week: []
  } as Record<string, any>,
  /** 页面内状态（在 onLoad 里初始化） */
  ui: null as any,

  onLoad() {
    let tipOff = false;
    try { tipOff = !!wx.getStorageSync(LOGIN_TIP_OFF); } catch (e) { /* 首次 */ }
    this.ui = { statusOpen: false, waterOpen: false, tipOff };
    // 第一次打开先到登录页，选「登录」或「不登录」
    const s = getState();
    if (!s.privacy && !s.welcomed) wx.reLaunch({ url: '/pages/privacy/index' });
  },
  onShow() {
    syncSteps('auto').catch(e => console.warn('步数同步失败', e));
    // 第一次问过微信运动之后的下一次进首页，再问要不要把计划加到日历（不和微信运动授权框撞在一起）
    let werunAsked = false;
    try { werunAsked = !!wx.getStorageSync('fit-werun-asked'); } catch (e) { /* 首次 */ }
    if (werunAsked && !(this as any).calTried) { (this as any).calTried = true; setTimeout(askCalendarOnce, 1200); }
  },
  /** 点三环里的「步数」：同步微信运动（首次会弹微信授权） */
  onRing(e: WechatMiniprogram.TouchEvent) {
    if (e.currentTarget.dataset.l !== '步数') return;
    haptic('faint');
    if (!getState().user.logged) { goLogin(); return; }
    wx.showLoading({ title: '同步微信步数' });
    syncSteps('tap')
      .then(n => { wx.hideLoading(); notify('已同步微信运动', `今天 ${thousands(n || 0)} 步`); })
      .catch(err => { wx.hideLoading(); notify('没同步上', (err as Error).message || '稍后再试'); });
  },
  onShareAppMessage() { return shareCard(); },

  render() {
    update(this as any, buildView(getState(), this.ui));
  },

  // ── 打卡
  onCheckinOpen() {
    // 精简模式：不用记睡眠和状态，点一下就打卡
    if (isSimple({ ...DEFAULT_FEATURES, ...(getState().feat || {}) })) { checkinNow('精简模式 · 坚持练就好'); return; }
    setSheet(this, { checkin: true }, SHEETS);
  },
  onCheckinClose() { setSheet(this, { checkin: false }, SHEETS); },
  onBanner(e: WechatMiniprogram.TouchEvent) {
    if (e.currentTarget.dataset.k === 'restore') setGame({ adj: 1, adjWhy: '' });
    else setGame({ paused: false, adj: 0.8, adjWhy: '休息周后回归' });
  },

  // ── 训练、饮食、计划
  onStart() { wx.switchTab({ url: '/pages/train/index' }); },
  onDiet() { wx.switchTab({ url: '/pages/diet/index' }); },
  onPlan() { wx.navigateTo({ url: '/pages/plan/index' }); },
  /** 未登录提示：点了才去登录，也可以关掉不再显示 */
  onLoginTip() { goLogin(); },
  onLoginTipClose() {
    this.ui.tipOff = true;
    try { wx.setStorageSync(LOGIN_TIP_OFF, 1); } catch (e) { /* 下次还显示 */ }
    this.render();
  },
  /** 引导不强制：想让目标更准时自己点进去 */
  onSetup() { wx.navigateTo({ url: '/pages/onboard/index' }); },
  onChat() { wx.navigateTo({ url: '/pages/chat/index' }); },

  // ── 今天状态
  onToggleStatus() { haptic('faint'); this.ui.statusOpen = !this.ui.statusOpen; this.render(); },
  onToggleWater() { haptic('faint'); this.ui.waterOpen = !this.ui.waterOpen; this.render(); },
  onStatusOption(e: WechatMiniprogram.TouchEvent) {
    haptic('faint');
    const intent = applyStatusOption(e.currentTarget.dataset.key, e.currentTarget.dataset.i);
    if (intent === 'pad-weight') this.openPad('body.weight', '体重', 'kg', getState().body.weight, true);
    if (intent === 'pain') setSheet(this, { pain: true }, SHEETS);
  },
  onPain() { setSheet(this, { pain: true }, SHEETS); },
  onDiary() { wx.navigateTo({ url: '/pages/diary-edit/index' }); },
  onPainClose() { setSheet(this, { pain: false }, SHEETS); },

  // ── 每周测量
  onWeekly() { setSheet(this, { weeklySheet: true }, SHEETS); },
  onWeeklyClose() { setSheet(this, { weeklySheet: false }, SHEETS); },
  onWeeklyField(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as string;
    haptic('faint');
    if (k === 'bf') { setSheet(this, { bodyFat: true }, SHEETS); return; }
    const [l, u, dec] = BODY_FIELDS[k];
    this.openPad('body.' + k, l, u, (getState().body as any)[k], dec > 0);
  },
  onBodyFatClose() { setSheet(this, { bodyFat: false }, SHEETS); },
  /** 拍本周身体照片：只存在这台手机里 */
  onPhotoShoot() {
    shootPhoto().then(() => {
      setState(st => ({ supp: { ...st.supp, photo: true } }));
      notify('已保存', '照片只存在这台手机里');
    }).catch(() => {});
  },
  onPhotoCompare() {
    setSheet(this, { weeklySheet: false }, SHEETS);
    wx.navigateTo({ url: '/pages/photo/index' });
  },

  // ── 数字键盘
  openPad(key: string, label: string, unit: string, value: number | null, decimal: boolean) {
    setSheet(this, { pad: { show: true, key, label, unit, value, decimal } }, SHEETS);
  },
  onPadConfirm(e: WechatMiniprogram.CustomEvent) {
    setNumber(this.data.pad.key, this.data.pad.label, e.detail.value);
    setSheet(this, { 'pad.show': false }, SHEETS);
  },
  onPadClose() { setSheet(this, { 'pad.show': false }, SHEETS); }
}));
