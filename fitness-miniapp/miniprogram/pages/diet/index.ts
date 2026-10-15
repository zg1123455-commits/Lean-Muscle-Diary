// 饮食：今天的蛋白质和热量、拍照记餐、照搬昨天、手动输入（AI 估算）、按餐分组的记录、AI 推荐下一餐
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { addMeal, mealCheer, note } from '../../store/actions';
import { records } from '../../store/records';
import type { AppState } from '../../store/state';
import { aiReady, askAi, parseJson } from '../../services/ai';
import { MEAL_SLOTS, REC_LOCAL } from '../../utils/constants';
import { C } from '../../utils/colors';
import { persistImage } from '../../utils/device';
import { thousands } from '../../utils/format';
import { dailyTargets, localEstimate, mealTotals, nextSlot } from '../../utils/nutrition';
import { MEAL_REC_SYS, MEAL_TEXT_SYS } from '../../utils/prompts';
import { setSheet } from '../../utils/tab-bar';
import { currentPlan } from '../../utils/training';

const SHEETS = ['mealSheet', 'capturing'];
const SLOT_INDEX: Record<string, number> = { 早餐: 0, 午餐: 1, 晚餐: 2, 加餐: 3 };

interface DietUi { text: string; busy: boolean; recBusy: boolean; photoBusy: boolean }

function buildView(s: AppState, ui: DietUi) {
  const T = dailyTargets(s), t = mealTotals(s), nx = nextSlot(s), fav = records.favorites[SLOT_INDEX[nx]] || ['', '', 0, 0];
  const groups = MEAL_SLOTS.map(slot => {
    const ms = s.meals.filter(m => m.slot === slot), k = ms.reduce((a, m) => a + (m.kcal || 0), 0);
    return {
      slot, sumK: ms.length ? k + ' kcal' : '',
      meals: ms.map(m => {
        const warn = /失败|示例/.test(m.by || '');
        return { id: String(m.id), text: m.text, p: m.p == null ? '…' : String(m.p), meta: (m.kcal == null ? '估算中' : m.kcal + ' kcal') + (warn ? ' · ' + (/失败/.test(m.by) ? '识别失败，数值为示例' : '示例结果') : '') };
      })
    };
  }).filter(g => g.meals.length);
  return {
    p: String(t.p), pT: `/ ${T.p} g`, pPct: Math.min(100, Math.round(t.p / T.p * 100)), pLeft: t.p >= T.p ? '今天蛋白质够了' : '还差 ' + (T.p - t.p) + ' g',
    k: thousands(t.kcal), kT: `/ ${thousands(T.kcal)} kcal`,
    photoTitle: `拍${nx}`, sameTitle: '照搬昨天' + nx, sameSub: fav[1],
    groups, empty: !groups.length, emptyText: '今天还没记。拍一张照就行，会自动归到' + nx + '。',
    // 手动输入弹层
    slots: MEAL_SLOTS.map(x => ({ l: x, bd: s.mealSlot === x ? C.accent : 'transparent', fg: s.mealSlot === x ? C.accent200 : C.n400 })),
    slot: s.mealSlot,
    btn: ui.busy ? '估算中…' : '记下',
    hint: ui.photoBusy ? '正在识别照片…' : aiReady(s) ? '写吃了什么，AI 估算蛋白质和热量。' : '写吃了什么。还没配置 AI，先用本地食物表粗估，配置后更准。',
    favs: records.favorites.slice(0, 3).map((f, i) => ({ f, i })).filter(({ f }, n, a) => f[1] && a.findIndex(x => x.f[1] === f[1]) === n).map(({ f: [tag, text, p, k], i }) => ({ i, tag, t: text, p: `${p} g`, k: `${k} kcal` })),
    recBtn: ui.recBusy ? '正在想…' : s.recs ? '换一批' : '不知道吃什么？让 AI 推荐',
    recOn: !!(s.recs && s.recs.length), recBy: s.recBy,
    recSub: `还差蛋白质 ${Math.max(0, T.p - t.p)} g · 热量 ${thousands(Math.max(0, T.kcal - t.kcal))} kcal`,
    recs: (s.recs || []).map((r, i) => ({ i, n: r[0], p: `${r[1]} g`, k: `${r[2]} kcal`, why: r[3] })),
    iconOnAccent: C.onAccent, iconAccent: C.accent, iconDim: C.n700, iconMuted: C.n300, iconAccent200: C.accent200
  };
}

Page({
  data: { mealSheet: false, capturing: false, text: '', groups: [], slots: [], favs: [], recs: [], iconOnAccent: C.onAccent, iconAccent: C.accent, iconDim: C.n700, iconMuted: C.n300, iconAccent200: C.accent200 } as Record<string, any>,
  ui: null as any,

  onLoad() {
    this.ui = { text: '', busy: false, recBusy: false, photoBusy: false } as DietUi;
    connect(this as any);
  },
  onShow() {
    const bar = (this as any).getTabBar && (this as any).getTabBar();
    if (bar) bar.select('/pages/diet/index');
    setVisible(this as any, true);
  },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },

  render() { update(this as any, buildView(getState(), this.ui)); },

  // ── 快捷记录
  onCamera() {
    setState({ mealSlot: nextSlot(getState()) });
    this.selectComponent('#capture').open();
  },
  onCaptureOpen() { setSheet(this, { capturing: true }, SHEETS); },
  onCaptureClose() { setSheet(this, { capturing: false }, SHEETS); },
  onCaptureError(e: WechatMiniprogram.CustomEvent) { note(e.detail.t, e.detail.l); },
  onSame() {
    const s = getState(), nx = nextSlot(s), fav = records.favorites[SLOT_INDEX[nx]];
    if (!fav || !fav[1]) { note('还没有可以照搬的记录', '先拍照或手动记一次'); return; }
    setState({ mealSlot: nx });
    addMeal(fav[1], fav[2], fav[3], '照搬昨天' + nx + ' · 一键记', nx);
  },
  /** 小程序里没有浏览器语音识别：先打字 */
  onVoice() {
    setState({ mealSlot: nextSlot(getState()), recs: null });
    this.openSheet();
    note('语音输入暂未开放', '先打字记录');
  },
  onManual() {
    setState({ mealSlot: nextSlot(getState()), recs: null });
    this.openSheet();
  },
  onDeleteMeal(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id as string;
    setState(s => ({ meals: s.meals.filter(m => String(m.id) !== id) }));
  },

  // ── 手动输入弹层
  openSheet() { setSheet(this, { mealSheet: true }, SHEETS); },
  onSheetClose() { setSheet(this, { mealSheet: false }, SHEETS); },
  onSlot(e: WechatMiniprogram.TouchEvent) { setState({ mealSlot: e.currentTarget.dataset.l }); },
  onText(e: WechatMiniprogram.Input) { this.ui.text = e.detail.value; this.setData({ text: e.detail.value }); },
  onQuick(e: WechatMiniprogram.TouchEvent) {
    const t = e.currentTarget.dataset.t, text = (this.ui.text ? this.ui.text + ' ' : '') + t;
    this.ui.text = text;
    this.setData({ text });
  },
  /** 写的内容交给 AI 估算；没有 AI 时用本地食物表 */
  async onAdd() {
    const text = this.ui.text.trim();
    if (!text) return;
    const s = getState(), id = s.mealId, slot = s.mealSlot;
    setState(st => ({ meals: [...st.meals, { id, slot, text, p: null, kcal: null, by: '估算中…' }], mealId: id + 1 }));
    this.ui.text = '';
    this.ui.busy = true;
    this.setData({ text: '' });
    setSheet(this, { mealSheet: false }, SHEETS);
    let r: { p: number; kcal: number }, by = 'AI 估算';
    try {
      const t = await askAi({ scene: 'meal_text', system: MEAL_TEXT_SYS, messages: [{ role: 'user', content: text }] });
      const j = parseJson<{ protein: number; kcal: number }>(t);
      r = { p: Math.round(j.protein), kcal: Math.round(j.kcal) };
      if (isNaN(r.p) || isNaN(r.kcal)) throw new Error('bad');
    } catch (e) {
      r = localEstimate(text);
      by = aiReady() ? 'AI 失败 · 本地估算' : '本地估算';
    }
    setState(st => ({ meals: st.meals.map(m => (m.id === id ? { ...m, ...r, by } : m)) }));
    this.ui.busy = false;
    this.render();
    mealCheer(slot, r.p, getState().meals.reduce((a, m) => a + (m.p || 0), 0));
  },
  /** 拍照：直接识别成一条记录 */
  onSheetPhoto() {
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'],
      success: async res => {
        const path = persistImage(res.tempFiles[0].tempFilePath);
        this.ui.photoBusy = true;
        this.render();
        try {
          const t = await askAi({ scene: 'meal_photo', messages: [{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜，按中国常见份量估算。只输出JSON：{"name":"菜名和份量","protein":克,"kcal":千卡}' }, { type: 'image', path }] }] });
          const j = parseJson<{ name: string; protein: number; kcal: number }>(t);
          setSheet(this, { mealSheet: false }, SHEETS);
          addMeal(j.name, Math.round(j.protein), Math.round(j.kcal), '拍照识别 · AI');
        } catch (e) {
          note('没认出来', aiReady() ? '换个角度重拍，或者手动输入' : '配置 AI 后才能识别照片');
        }
        this.ui.photoBusy = false;
        this.render();
      }
    });
  },
  onFav(e: WechatMiniprogram.TouchEvent) {
    const f = records.favorites[Number(e.currentTarget.dataset.i)];
    setSheet(this, { mealSheet: false }, SHEETS);
    addMeal(f[1], f[2], f[3], '常吃 · 一键记');
  },
  /** AI 推荐下一餐吃什么；没有 AI 时从本地清单里挑最接近缺口的 3 个 */
  async onRecommend() {
    if (this.ui.recBusy) return;
    const s = getState(), T = dailyTargets(s), t = mealTotals(s), rp = Math.max(0, T.p - t.p), rk = Math.max(0, T.kcal - t.kcal);
    this.ui.recBusy = true;
    this.render();
    let list: [string, number, number, string][], by = 'AI 推荐';
    try {
      const txt = await askAi({
        scene: 'meal_rec', system: MEAL_REC_SYS,
        messages: [{ role: 'user', content: `今天${currentPlan(s).day}日，目标「${T.g[1]}」。已吃：${s.meals.map(m => m.slot + ' ' + m.text).join('；') || '无'}。还差蛋白质 ${rp} g、热量 ${rk} kcal。下一餐是${s.mealSlot}，推荐 3 个选择。` }]
      });
      list = parseJson<any[]>(txt, 'array').slice(0, 3).map(x => [x.name, Math.round(x.p), Math.round(x.kcal), x.why]);
    } catch (e) {
      by = aiReady() ? 'AI 失败 · 本地推荐' : '本地推荐 · 配置 AI 后按你的口味推荐';
      list = [...REC_LOCAL].sort((a, b) => (Math.abs(a[1] - rp) + Math.max(0, a[2] - rk) / 20) - (Math.abs(b[1] - rp) + Math.max(0, b[2] - rk) / 20)).slice(0, 3);
    }
    this.ui.recBusy = false;
    setState({ recs: list, recBy: by });
  },
  onRecAdd(e: WechatMiniprogram.TouchEvent) {
    const r = (getState().recs || [])[Number(e.currentTarget.dataset.i)];
    if (!r) return;
    setState(s => ({ recs: (s.recs || []).filter(x => x !== r) }));
    addMeal(r[0], r[1], r[2], '按推荐');
  }
});
