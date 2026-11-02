// 饮食：今天的蛋白质、热量和膳食纤维，拍照记餐、照搬昨天、手动输入（AI 估算）、从食物库选，按餐分组的记录、AI 推荐下一餐；
// 入口：食物库、饮食相册、饮食报表
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { addMeal, mealCheer, notify } from '../../store/actions';
import { records } from '../../store/records';
import type { AppState } from '../../store/state';
import { aiAfter, aiReady, askAi, needLogin, parseJson } from '../../services/ai';
import { DEFAULT_FEATURES, MEAL_SLOTS } from '../../utils/constants';
import { C } from '../../utils/colors';
import { haptic, persistImage, pickImages } from '../../utils/device';
import { startVoice, stopVoice } from '../../services/voice';
import { thousands } from '../../utils/format';
import { dailyTargets, FIBER_GOAL, mealTotals, nextSlot } from '../../utils/nutrition';
import { mealClientId } from '../../services/record-sync';
import { removeMealPhoto, updateMealPhoto } from '../../utils/meal-photos';
import { MEAL_ITEMS_ASK, MEAL_REC_SYS } from '../../utils/prompts';
import { goLogin } from '../../services/boot';
import { estimateMeal, mergeItems, parseItems } from '../../services/meal-estimate';
import { setSheet } from '../../utils/tab-bar';
import { currentPlan } from '../../utils/training';
import { localRecs, recRequest, rememberRecs } from '../../services/meal-rec';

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
    hint: ui.photoBusy ? '正在识别照片…' : aiReady(s) ? '写吃了什么，AI 估算蛋白质和热量。' : '写吃了什么。AI 还不能用，先用本地食物表粗估，配置后更准。',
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
    const entries = await estimateMeal(text, slot, true);
    entries.forEach(({ text: t, p, kcal, by, slot: sl, fat, carb, fiber }) => addMeal(t, p, kcal, by, sl, { fat, carb, fiber }));
    this.setData({ sayBusy: false });
    setSheet(this, { sayOpen: false }, SHEETS);
    const n = entries.reduce((a, x) => a + x.items.length, 0);
    notify('记好了', `${n ? `AI 拆成 ${n} 样 · ` : ''}${entries.reduce((a, x) => a + x.kcal, 0)} kcal · 蛋白质 ${entries.reduce((a, x) => a + x.p, 0)} g`);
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
    // AI 拆开后，记录文字换成逐样带份量的写法，看得出是怎么算的
    const [{ items, by, text: detail, slot: _s, ...r }] = await estimateMeal(text, slot, false);
    setState(st => ({ meals: st.meals.map(m => (m.id === id ? { ...m, ...r, by, text: items.length ? detail : m.text } : m)) }));
    if (items.length) notify(`${slot}记好了`, `AI 拆成 ${items.length} 样 · ${r.kcal} kcal · 蛋白质 ${r.p} g`);
    const done = getState().meals.find(m => m.id === id);
    if (done) updateMealPhoto(mealClientId(done), done);
    this.ui.busy = false;
    this.render();
    mealCheer(slot, r.p, getState().meals.reduce((a, m) => a + (m.p || 0), 0));
  },
  /** 拍照：直接识别成一条记录 */
  onSheetPhoto() {
    if (needLogin()) { goLogin(); return; }
    pickImages(1, { title: '拍这一餐', save: getState().game.mealSave !== false }).then(async ([tmp]) => {
      const path = persistImage(tmp);
      this.ui.photoBusy = true;
      this.render();
      try {
        const slot = getState().mealSlot;
        const t = await askAi({ scene: 'meal_photo', messages: [{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜。' + MEAL_ITEMS_ASK }, { type: 'image', path }] }] });
        const items = parseItems(parseJson(t), slot);
        if (!items.length) throw new Error('empty');
        const [m] = mergeItems(items.map(x => ({ ...x, slot })), `拍照识别 · ${items.length} 样`);
        setSheet(this, { mealSheet: false }, SHEETS);
        addMeal(m.text, m.p, m.kcal, m.by, slot, { fat: m.fat, carb: m.carb, fiber: m.fiber, photo: path });
      } catch (e) {
        notify('没认出来', aiReady() ? '换个角度重拍，或者手动输入' : `${aiAfter()}才能识别照片`);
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
        messages: [{ role: 'user', content: recRequest(s, slot, currentPlan(s).day, T.g[1], rp, rk) }]
      });
      list = parseJson<any[]>(txt, 'array').slice(0, 3).map(x => [x.name, Math.round(x.p), Math.round(x.kcal), x.why]);
    } catch (e) {
      by = aiReady() ? 'AI 失败 · 本地推荐' : `本地推荐 · ${aiAfter()}按你的口味推荐`;
      list = localRecs(s.recSeen, rp, rk);
    }
    this.ui.recBusy = false;
    setState(st => ({ recs: list, recBy: by, recSeen: rememberRecs(st.recSeen, list.map(r => r[0])) }));
  },
  onRecAdd(e: WechatMiniprogram.TouchEvent) {
    const r = (getState().recs || [])[Number(e.currentTarget.dataset.i)];
    if (!r) return;
    setState(s => ({ recs: (s.recs || []).filter(x => x !== r) }));
    addMeal(r[0], r[1], r[2], '按推荐', this.ui.recSlot || nextSlot(getState()));
  }
}));
