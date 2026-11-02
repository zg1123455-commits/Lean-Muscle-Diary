// 我的：登录 / 头像昵称、公告栏、目标与身体数据（弹层修改）、训练计划 / 体检 / 提醒 / 功能开关 / 积分 / 数据与账号 / AI 服务入口
import { getState, setState } from '../../store/index';
import { records } from '../../store/records';
import { storePage, update } from '../../store/connect';
import { notify, setNumber } from '../../store/actions';
import type { AppState } from '../../store/state';
import { aiLabel, aiReady } from '../../services/ai';
import { listNotices, saveProfile } from '../../services/auth';
import type { Notice } from '../../services/auth';
import { goLogin, signIn, signOut, loadRecords, shareCard } from '../../services/boot';
import { C, accentAlpha } from '../../utils/colors';
import { DEFAULT_FEATURES, FEATS, GOAL_EFFECT, GOALS, PROFILE_FIELDS, WD } from '../../utils/constants';
import { persistImage } from '../../utils/device';
import { oneDecimal, thousands } from '../../utils/format';
import { dailyTargets } from '../../utils/nutrition';
import { setSheet } from '../../utils/tab-bar';

const SHEETS = ['goalSheet', 'pad.show', 'noticeSheet'];
const NOTICE_CACHE = 'fit-notices';
const STEP_GOAL = [1000, 50000];
const NOTICE_READ = 'fit-notice-read';

/** 公告列表 → 页面数据：最新一条（置顶优先）显示在公告栏，有没看过的显示红点 */
function noticeView(list: Notice[]) {
  let read: string[] = [];
  try { read = wx.getStorageSync(NOTICE_READ) || []; } catch (e) { /* 首次 */ }
  const items = list.map(n => ({ id: n.id, t: n.title, c: n.content, pin: n.pinned, d: (n.startAt || '').slice(0, 10), unread: !read.includes(n.id) }));
  return { notices: items, noticeTop: items[0] || null, noticeUnread: items.filter(n => n.unread).length };
}

function buildView(s: AppState, busy: boolean) {
  const p = s.profile, T = dailyTargets(s), g = s.game, u = s.user, F = { ...DEFAULT_FEATURES, ...s.feat, ...s.remoteFeat };
  const rows: [string, string, string, string?][] = [
    ['plan', '训练计划', s.plan.map(d => d.day).join(' / ') + ' · ' + [...s.sched.days].sort((a, b) => a - b).map(d => WD[d].slice(1)).join('、')],
    ['exercises', '动作库', '常用动作 · 步骤和示意图'],
    ...(F.diary ? [['diary', '手记', records.diary.length ? `${records.diary.length} 条 · 最近 ${records.diary[0].date.slice(5).replace('-', '/')}` : '随手记 · AI 帮你整理'] as [string, string, string]] : []),
    ['health', '体检报告', s.health ? '已上传 · 计划已调整' : '选填 · 让计划更贴合', s.health ? C.accent300 : undefined],
    ['remind', '提醒与日历', g.paused ? '休息中' : (g.tRem ? g.tTime + ' · 开' : '提醒已关') + (g.calAt ? ' · 已加日历' : '')],
    ['features', '功能开关', `可选功能开了 ${FEATS.filter(([k]) => F[k]).length} / ${FEATS.length}`],
    ...(F.game ? [['rewards', '积分与奖励', `Lv.${Math.floor(g.xp / 500) + 1} · 测试中`] as [string, string, string]] : []),
    ['account', '数据与账号', '导出 · 隐私 · 注销'],
    ['ai-service', 'AI 服务', aiLabel(s), aiReady(s) ? C.accent300 : undefined],
    ['feedback', '意见反馈', '问题和建议']
  ];
  return {
    logged: !!u.logged, nick: u.nick || '', avatar: u.avatar || '', init: (u.nick || '我').slice(0, 1),
    uSub: '已登录 · 记录已同步到云端', loginTxt: busy ? '登录中…' : '微信一键登录',
    loginD: u.out ? '已退出登录，记录只存在这台手机里' : '不登录也能用，记录存在这台手机里。登录后可用 AI，记录同步到云端',
    goal: T.g[1], target: `蛋白质 ${T.p} g · 热量 ${thousands(T.kcal)} kcal`,
    stepsTxt: `每天步数目标 ${p.stepGoal || 8000} 步`,
    prof: `${p.sex} · ${oneDecimal(p.height)} cm · ${oneDecimal(p.weight)} kg · ${oneDecimal(p.age)} 岁`,
    rows: rows.map(([k, l, v, fg]) => ({ k, l, v, fg: fg || C.n500 })),
    // 目标弹层
    goals: GOALS.map(([k, l, d]) => { const on = p.goal === k; return { k, l, d, eff: GOAL_EFFECT[k], bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.text, bg: on ? accentAlpha(10) : 'transparent' }; }),
    sexes: ['男', '女'].map(x => ({ l: x, bd: p.sex === x ? C.accent : C.divider, fg: p.sex === x ? C.accent200 : C.text })),
    fields: [...Object.entries(PROFILE_FIELDS), ['stepGoal', ['每天步数目标', '步', 0]] as [string, [string, string, number]]].map(([k, [l, uu, d]]) => ({ k, l, u: uu, d, v: (p as any)[k] == null ? '—' : k === 'stepGoal' ? String(p.stepGoal || 8000) : oneDecimal((p as any)[k]) })),
    sheetTarget: `蛋白质 ${T.p} g · 热量 ${thousands(T.kcal)} kcal`,
    targetWhy: `蛋白质 = 体重的斤数（${oneDecimal(p.weight * 2)} 斤）；热量按「${T.g[1]}」${T.g[3] > 0 ? '小幅盈余' : T.g[3] < 0 ? '适度缺口' : '持平'}`,
    iconPerson: C.n400
  };
}

Page(storePage({
  data: { goalSheet: false, noticeSheet: false, notices: [], noticeTop: null, noticeUnread: 0, pad: { show: false, key: '', label: '', unit: '', value: null, decimal: true }, rows: [], goals: [], sexes: [], fields: [], iconPerson: C.n400 } as Record<string, any>,
  ui: null as unknown as { busy: boolean },

  onLoad() { this.ui = { busy: false }; },
  onShow() {
    this.loadNotices();
  },
  render() { update(this as any, buildView(getState(), this.ui.busy)); },

  // ── 公告：先显示上次缓存的，再从服务器刷新（断网时用缓存）
  loadNotices() {
    try { const c = wx.getStorageSync(NOTICE_CACHE); if (c) this.setData(noticeView(c)); } catch (e) { /* 没有缓存 */ }
    listNotices().then(list => {
      try { wx.setStorageSync(NOTICE_CACHE, list); } catch (e) { /* 存不了下次再拉 */ }
      this.setData(noticeView(list));
    }).catch(e => console.warn('公告获取失败', e));
  },
  onNoticeOpen() {
    const ids = (this.data.notices as { id: string }[]).map(n => n.id);
    try { wx.setStorageSync(NOTICE_READ, ids); } catch (e) { /* 下次还显示红点 */ }
    setSheet(this, { noticeSheet: true }, SHEETS);
  },
  onNoticeClose() {
    setSheet(this, { noticeSheet: false }, SHEETS);
    try { this.setData(noticeView(wx.getStorageSync(NOTICE_CACHE) || [])); } catch (e) { /* 忽略 */ }
  },

  // ── 分享（按钮 open-type=share 和右上角菜单都用这张卡片）
  onShareAppMessage() { return shareCard(); },
  onShareTimeline() { const c = shareCard(); return { title: c.title, imageUrl: c.imageUrl }; },

  // ── 登录与资料
  async onLogin() {
    if (this.ui.busy) return;
    // 没同意过条款：去登录页看条款、自己选择；同意过（只是退出了）直接登录
    if (!getState().privacy) { goLogin(); return; }
    this.ui.busy = true;
    this.render();
    try {
      await signIn();
      notify('登录成功', getState().user.nick ? '记录正在同步' : '设置一下头像和昵称');
      loadRecords();
    } catch (e) {
      notify('登录失败', (e as Error).message || '稍后再试');
    }
    this.ui.busy = false;
    this.render();
  },
  onLogout() {
    wx.showModal({
      title: '退出登录', content: '退出后记录只保存在这台手机里，不再同步到云端；云端数据不受影响，再次登录即可恢复同步。', confirmText: '退出',
      success: r => {
        if (!r.confirm) return;
        signOut().then(() => notify('已退出登录', '')).catch(() => notify('已退出登录', ''));
      }
    });
  },
  onAvatar(e: WechatMiniprogram.CustomEvent) {
    const tmp = e.detail.avatarUrl as string;
    if (!tmp) return;
    const path = persistImage(tmp);
    setState(s => ({ user: { ...s.user, avatar: path } }));
    saveProfile({ avatarPath: path }).catch(() => notify('头像没同步上', '联网后再换一次'));
  },
  onNick(e: WechatMiniprogram.Input) {
    const nick = String(e.detail.value || '').slice(0, 16);
    setState(s => ({ user: { ...s.user, nick } }));
  },
  onNickDone(e: WechatMiniprogram.InputBlur) {
    const nick = String(e.detail.value || '').trim().slice(0, 16);
    if (nick) saveProfile({ nickname: nick }).catch(() => {});
  },

  // ── 目标与身体数据
  onGoalOpen() { setSheet(this, { goalSheet: true }, SHEETS); },
  onGoalClose() { setSheet(this, { goalSheet: false }, SHEETS); },
  onPickGoal(e: WechatMiniprogram.TouchEvent) { setState(s => ({ profile: { ...s.profile, goal: e.currentTarget.dataset.k } })); },
  onPickSex(e: WechatMiniprogram.TouchEvent) { setState(s => ({ profile: { ...s.profile, sex: e.currentTarget.dataset.l } })); },
  onField(e: WechatMiniprogram.TouchEvent) {
    const { k, l, u, d } = e.currentTarget.dataset;
    this.setData({ pad: { show: true, key: 'profile.' + k, label: l, unit: u, value: (getState().profile as any)[k], decimal: d > 0 } });
  },
  onPadConfirm(e: WechatMiniprogram.CustomEvent) {
    const v = e.detail.value as number | null;
    if (this.data.pad.key === 'profile.stepGoal' && (v == null || v < STEP_GOAL[0] || v > STEP_GOAL[1])) { notify('步数目标超出范围', `填 ${STEP_GOAL[0]} 到 ${STEP_GOAL[1]} 之间的数`); return; }
    setNumber(this.data.pad.key, this.data.pad.label, e.detail.value);
    this.setData({ 'pad.show': false });
  },
  onPadClose() { this.setData({ 'pad.show': false }); },

  // ── 入口
  onRow(e: WechatMiniprogram.TouchEvent) { wx.navigateTo({ url: `/pages/${e.currentTarget.dataset.k}/index` }); },
  onRedo() {
    setState({ onboarded: false, obStep: 0 });
    wx.reLaunch({ url: '/pages/onboard/index' });
  }
}));
