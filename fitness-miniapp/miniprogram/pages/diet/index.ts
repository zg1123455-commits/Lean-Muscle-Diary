// 饮食：今天的蛋白质、热量和膳食纤维，拍照记餐、照搬昨天、手动输入（AI 估算）、从食物库选，按餐分组的记录、AI 推荐下一餐；
// 入口：食物库、饮食相册、饮食报表
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { addMeal, mealCheer, notify } from '../../store/actions';
import { records } from '../../store/records';
import type { AppState } from '../../store/state';
import { aiReady, askAi, parseJson } from '../../services/ai';
import { DEFAULT_FEATURES, MEAL_SLOTS, REC_LOCAL } from '../../utils/constants';
import { C } from '../../utils/colors';
import { haptic, persistImage, pickImages } from '../../utils/device';
import { startVoice, stopVoice } from '../../services/voice';
import { thousands } from '../../utils/format';
import { dailyTargets, FIBER_GOAL, localEstimate, macrosOf, mealTotals, nextSlot } from '../../utils/nutrition';
import type { Estimate } from '../../utils/nutrition';
import { cachedCatalog } from '../../services/catalog';
import { mealClientId } from '../../services/record-sync';
import { removeMealPhoto, updateMealPhoto } from '../../utils/meal-photos';
import { MEAL_REC_SYS, MEAL_TEXT_SYS } from '../../utils/prompts';
import { setSheet } from '../../utils/tab-bar';
import { currentPlan } from '../../utils/training';

const SHEETS = ['mealSheet', 'capturing', 'sayOpen'];
const SLOT_INDEX: Record<string, number> = { 早餐: 0, 午餐: 1, 晚餐: 2, 加餐: 3 };

/** recSlot = 推荐卡片选中的餐次（默认下一餐） */
interface DietUi { text: string; busy: boolean; recBusy: boolean; photoBusy: boolean; recSlot: string }

function buildView(s: AppState, ui: DietUi) {
  const fAi = ({ ...DEFAULT_FEATURES, ...s.feat, ...s.remoteFeat } as Record<string, boolean>).ai !== false;
  const T = dailyTargets(s), t = mealTotals(s), nx = nextSlot(s), fav = records.favorites[SLOT_INDEX[nx]] || ['', '', 0, 0];
  const groups = MEAL_SLOTS.map(slot => {
    const ms = s.meals.filter(m => m.slot === slot), k = ms.reduce((a, m) => a + (m.kcal || 0), 0);
    return {
      slot, sumK: ms.length ? k + ' kcal' : '',
      meals: ms.map(m => {
        const warn = /失败|示例/.test(m.by || '');
        return { id: String(m.id), text: m.text, p: m.p == null ? '…' : String(m.p), meta: (m.kcal == null ? '估算中' : m.kcal + ' kcal') + (m.fiber ? ` · 纤维 ${m.fiber} g` : '') + (warn ? ' · ' + (/失败/.test(m.by) ? '识别失败，数值为示例' : '示例结果') : '') };
      })
    };
  }).filter(g => g.meals.length);
  return {
    fAi,
    p: String(t.p), pT: `/ ${T.p} g`, pPct: Math.min(100, Math.round(t.p / T.p * 100)), pLeft: t.p >= T.p ? '今天蛋白质够了' : '还差 ' + (T.p - t.p) + ' g',
    k: thousands(t.kcal), kT: `/ ${thousands(T.kcal)} kcal`,
    fiber: t.fiber, fiberT: FIBER_GOAL, fiberPct: Math.min(100, Math.round(t.fiber / FIBER_GOAL * 100)),
    photoTitle: `拍${nx}`, sameTitle: '照搬昨天' + nx, sameSub: fav[1],
    groups, empty: !groups.length, emptyText: '今天还没记。拍一张照就行，会自动归到' + nx + '。',
    // 手动输入弹层
    slots: MEAL_SLOTS.map(x => ({ l: x, bd: s.mealSlot === x ? C.accent : 'transparent', fg: s.mealSlot === x ? C.accent200 : C.n400 })),
    slot: s.mealSlot,
    btn: ui.busy ? '估算中…' : '记下',
    hint: ui.photoBusy ? '正在识别照片…' : aiReady(s) ? '写吃了什么，AI 估算蛋白质和热量。' : '写吃了什么。还没配置 AI，先用本地食物表粗估，配置后更准。',
    favs: records.favorites.slice(0, 3).map((f, i) => ({ f, i })).filter(({ f }, n, a) => f[1] && a.findIndex(x => x.f[1] === f[1]) === n).map(({ f: [tag, text, p, k], i }) => ({ i, tag, t: text, p: `${p} g`, k: `${k} kcal` })),
    recSlot: ui.recSlot || nx,
    recSlots: MEAL_SLOTS.map(l => { const on = l === (ui.recSlot || nx); return { l, bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n400 }; }),
    recBtn: ui.recBusy ? 'AI 正在想…' : s.recs ? '换一批' : `AI 推荐${ui.recSlot || nx}吃什么`,
    recOn: !!(s.recs && s.recs.length), recBy: s.recBy,
    recSub: `还差蛋白质 ${Math.max(0, T.p - t.p)} g · 热量 ${thousands(Math.max(0, T.kcal - t.kcal))} kcal`,
    recs: (s.recs || []).map((r, i) => ({ i, n: r[0], p: `${r[1]} g`, k: `${r[2]} kcal`, why: r[3] })),
    iconOnAccent: C.onAccent, iconAccent: C.accent, iconDim: C.n700, iconMuted: C.n300, iconAccent200: C.accent200
  };
}

Page(storePage({
  data: { mealSheet: false, capturing: false, sayOpen: false, sayText: '', sayBusy: false, listening: false, sayHint: '', text: '', groups: [], slots: [], favs: [], recs: [], iconOnAccent: C.onAccent, iconAccent: C.accent, iconDim: C.n700, iconMuted: C.n300, iconAccent200: C.accent200 } as Record<string, any>,
  ui: null as any,

  onLoad() {
    this.ui = { text: '', busy: false, recBusy: false, photoBusy: false, recSlot: '' } as DietUi;
  },

  render() { update(this as any, buildView(getState(), this.ui)); },

  // ── 快捷记录
  onCamera() {
    setState({ mealSlot: nextSlot(getState()) });
    this.selectComponent('#capture').open();
  },
  onCaptureOpen() { setSheet(this, { capturing: true }, SHEETS); },
  onCaptureClose() { setSheet(this, { capturing: false }, SHEETS); },
  onCaptureError(e: WechatMiniprogram.CustomEvent) { notify(e.detail.t, e.detail.l); },
  onSame() {
    const s = getState(), nx = nextSlot(s), fav = records.favorites[SLOT_INDEX[nx]];
    if (!fav || !fav[1]) { notify('还没有可以照搬的记录', '先拍照或手动记一次'); return; }
    setState({ mealSlot: nx });
    addMeal(fav[1], fav[2], fav[3], '照搬昨天' + nx + ' · 一键记', nx);
  },
  // ── 说一句：按住说话（同声传译插件转文字）或打字，可以一次说几样、几餐，AI 拆成一条条记录
  onSay() { setSheet(this, { sayOpen: true, sayText: '', sayHint: '' }, SHEETS); },
  onSayClose() { if (!this.data.sayBusy && !this.data.listening) setSheet(this, { sayOpen: false }, SHEETS); },
  onVoiceStart() {
    if (this.data.sayBusy || this.data.listening) return;
    const before = String(this.data.sayText || '');
    haptic('faint');
    this.setData({ listening: true, sayHint: '正在听…说完松开' });
    startVoice({
      onText: t => this.setData({ sayText: (before + t).slice(0, 120) }),
      onEnd: t => {
        const text = (before + t).slice(0, 120).trim();
        this.setData({ listening: false, sayText: text, sayHint: '' });
        if (t.trim()) this.onSaySave(); // 说完直接记
      },
      onFail: msg => this.setData({ listening: false, sayHint: msg })
    });
  },
  onVoiceEnd() { if (this.data.listening) stopVoice(); },
  onSayInput(e: WechatMiniprogram.Input) { this.setData({ sayText: e.detail.value }); },
  async onSaySave() {
    const text = String(this.data.sayText || '').trim(), slot = nextSlot(getState());
    if (!text || this.data.sayBusy) return;
    this.setData({ sayBusy: true });
    let items: ({ slot: string; name: string } & Estimate)[] = [], by = 'AI 估算 · 记一句';
    try {
      const t = await askAi({ scene: 'meal_voice', messages: [{ role: 'user', content: `用户说：「${text}」\n把吃的东西拆成一条条记录，按中国常见份量估算。餐次只能是 早餐/午餐/晚餐/加餐，没说是哪餐就用「${slot}」。只输出 JSON 数组：[{"slot":"餐次","name":"吃了什么含份量","protein":克,"kcal":千卡,"fat":脂肪克,"carb":碳水克,"fiber":膳食纤维克}]` }] });
      items = parseJson<any[]>(t, 'array').filter(x => x && x.name).slice(0, 8).map(x => ({
        slot: MEAL_SLOTS.includes(x.slot) ? x.slot : slot, name: String(x.name).slice(0, 40), p: Math.max(0, Math.round(Number(x.protein) || 0)), kcal: Math.max(0, Math.round(Number(x.kcal) || 0)), ...macrosOf(x)
      }));
      if (!items.length) throw new Error('empty');
    } catch (e) {
      items = [{ slot, name: text.slice(0, 40), ...localEstimate(text, cachedCatalog('food')) }];
      by = aiReady() ? 'AI 失败 · 本地估算' : '本地估算';
    }
    items.forEach(({ name, p, kcal, slot: sl, ...macros }) => addMeal(name, p, kcal, by, sl, macros));
    this.setData({ sayBusy: false });
    setSheet(this, { sayOpen: false }, SHEETS);
    notify('记好了', items.length > 1 ? `拆成 ${items.length} 条` : `${items[0].name} · ${items[0].p} g 蛋白质`);
  },
  onManual() {
    setState({ mealSlot: nextSlot(getState()), recs: null });
    this.openSheet();
  },
  onFoods() { wx.navigateTo({ url: `/pages/foods/index?slot=${encodeURIComponent(nextSlot(getState()))}` }); },
  onAlbum() { wx.navigateTo({ url: '/pages/meal-album/index' }); },
  onReport() { wx.navigateTo({ url: '/pages/diet-report/index' }); },
  onDeleteMeal(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id as string, m = getState().meals.find(x => String(x.id) === id);
    if (m) removeMealPhoto(mealClientId(m));
    setState(s => ({ meals: s.meals.filter(x => String(x.id) !== id) }));
  },

  // ── 手动输入弹层
  openSheet() { setSheet(this, { mealSheet: true }, SHEETS); },
  onSheetClose() { setSheet(this, { mealSheet: false }, SHEETS); },
  onSlot(e: WechatMiniprogram.TouchEvent) { setState({ mealSlot: e.currentTarget.dataset.l }); },
  onText(e: WechatMiniprogram.Input) { this.ui.text = e.detail.value; this.setData({ text: e.detail.value }); },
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
    let r: Estimate, by = 'AI 估算';
    try {
      const t = await askAi({ scene: 'meal_text', system: MEAL_TEXT_SYS, messages: [{ role: 'user', content: text }] });
      const j = parseJson<{ protein: number; kcal: number }>(t);
      r = { p: Math.round(j.protein), kcal: Math.round(j.kcal), ...macrosOf(j) };
      if (isNaN(r.p) || isNaN(r.kcal)) throw new Error('bad');
    } catch (e) {
      r = localEstimate(text, cachedCatalog('food'));
      by = aiReady() ? 'AI 失败 · 本地估算' : '本地估算';
    }
    setState(st => ({ meals: st.meals.map(m => (m.id === id ? { ...m, ...r, by } : m)) }));
    const done = getState().meals.find(m => m.id === id);
    if (done) updateMealPhoto(mealClientId(done), done);
    this.ui.busy = false;
    this.render();
    mealCheer(slot, r.p, getState().meals.reduce((a, m) => a + (m.p || 0), 0));
  },
  /** 拍照：直接识别成一条记录 */
  onSheetPhoto() {
    pickImages(1, { title: '拍这一餐', save: getState().game.mealSave !== false }).then(async ([tmp]) => {
      const path = persistImage(tmp);
      this.ui.photoBusy = true;
      this.render();
      try {
        const t = await askAi({ scene: 'meal_photo', messages: [{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜，按中国常见份量估算。只输出JSON：{"name":"菜名和份量","protein":克,"kcal":千卡,"fat":脂肪克,"carb":碳水克,"fiber":膳食纤维克}' }, { type: 'image', path }] }] });
        const j = parseJson<{ name: string; protein: number; kcal: number }>(t);
        setSheet(this, { mealSheet: false }, SHEETS);
        addMeal(j.name, Math.round(j.protein), Math.round(j.kcal), '拍照识别 · AI', getState().mealSlot, { ...macrosOf(j), photo: path });
      } catch (e) {
        notify('没认出来', aiReady() ? '换个角度重拍，或者手动输入' : '配置 AI 后才能识别照片');
      }
      this.ui.photoBusy = false;
        this.render();
    }).catch(() => { /* 取消或已提示原因 */ });
  },
  onFav(e: WechatMiniprogram.TouchEvent) {
    const f = records.favorites[Number(e.currentTarget.dataset.i)];
    setSheet(this, { mealSheet: false }, SHEETS);
    addMeal(f[1], f[2], f[3], '常吃 · 一键记');
  },
  /** AI 推荐下一餐吃什么；没有 AI 时从本地清单里挑最接近缺口的 3 个 */
  /** 推荐卡片切换餐次：清掉上一批推荐 */
  onRecSlot(e: WechatMiniprogram.TouchEvent) {
    this.ui.recSlot = e.currentTarget.dataset.l;
    setState({ recs: null });
    this.render();
  },
  async onRecommend() {
    if (this.ui.recBusy) return;
    const slot = this.ui.recSlot || nextSlot(getState());
    setState({ mealSlot: slot });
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
    addMeal(r[0], r[1], r[2], '按推荐', this.ui.recSlot || nextSlot(getState()));
  }
}));
