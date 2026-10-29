// 身体照片：选两天对比（并排 / 滑动），配上两天的体重、腰围、胸围、体脂变化；按时间段浏览历史照片。照片只存在手机里
import { saveToAlbum } from '../../utils/device';
import { getState, setState } from '../../store/index';
import { storePage, update } from '../../store/connect';
import { notify } from '../../store/actions';
import { C, accentAlpha, textAlpha } from '../../utils/colors';
import { fromIso, toIso, today } from '../../utils/date';
import { oneDecimal } from '../../utils/format';
import { photoEntries, shootPhoto } from '../../utils/photos';
import type { PhotoEntry } from '../../utils/photos';

interface PhotoUi { a: number | null; b: number | null; mode: 'side' | 'slide'; split: number; rg: string | null; gridN: number; pick: 'A' | 'B' | null; pickN: number; view: number | null }

const RANGES: [string, string, number][] = [['d1', '今天', 0], ['d3', '近 3 天', 2], ['w', '近 7 天', 7], ['m', '近 30 天', 30], ['q', '近 90 天', 90], ['all', '全部', 1e9]];
const METRICS: [string, keyof PhotoEntry, string][] = [['体重', 'w', 'kg'], ['腰围', 'waist', 'cm'], ['胸围', 'chest', 'cm'], ['体脂率', 'bf', '%']];
const photoDateLabel = (h: PhotoEntry) => { const d = fromIso(h.iso); return `${d.getMonth() + 1}月${d.getDate()}日`; };
const photoDayLabel = (h: PhotoEntry) => `第 ${h.day} 天`;
const changeText = (a: number, b: number, u: string) => { const d = Math.round((b - a) * 10) / 10; return d === 0 ? '持平' : `${d > 0 ? '+' : '−'}${oneDecimal(Math.abs(d))} ${u}`; };

function buildView(ui: PhotoUi, shotThisWeek: boolean) {
  let H = photoEntries();
  if (!H.length) H = [{ iso: toIso(today()), day: 1, w: 0, waist: 0, chest: 0, bf: 0, photo: '' }];
  const n = H.length, ia = Math.min(ui.a ?? 0, n - 1), ib = Math.min(ui.b ?? n - 1, n - 1), A = H[ia], B = H[ib];
  const rg = RANGES.find(r => r[0] === ui.rg), lastDay = H[n - 1].day;
  const inR = rg ? H.map((h, i) => ({ h, i })).filter(({ h }) => lastDay - h.day <= rg[2]).reverse() : [];
  const pres: [string, number, number][] = [['第一次 vs 最新', 0, n - 1], ['4 周前 vs 最新', Math.max(0, n - 5), n - 1], ['上周 vs 最新', Math.max(0, n - 2), n - 1]];
  const pv = ui.view != null ? H[ui.view] : null;
  return {
    head: `${n} 次 · ${photoDateLabel(H[0])}起，每周一次`, shootT: shotThisWeek ? '本周已拍' : '拍本周',
    modes: ([['side', '并排'], ['slide', '滑动']] as [string, string][]).map(([k, l]) => ({ k, l, bg: ui.mode === k ? textAlpha(10) : 'transparent', fg: ui.mode === k ? C.text : C.n400 })),
    side: ui.mode === 'side', slide: ui.mode === 'slide',
    aK: photoDayLabel(A), aD: photoDateLabel(A), bK: photoDayLabel(B), bD: photoDateLabel(B), aIso: A.iso, bIso: B.iso, aPhoto: A.photo, bPhoto: B.photo,
    split: ui.split, clip: `inset(0 ${100 - ui.split}% 0 0)`, line: `${ui.split}%`,
    pres: pres.map(([l, a, b], i) => { const on = a === ia && b === ib; return { i, l, bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n300 }; }),
    span: `${photoDateLabel(A)} → ${photoDateLabel(B)} · 相隔 ${Math.abs(B.day - A.day)} 天`,
    cards: METRICS.map(([l, k, u]) => { const a = A[k] as number, b = B[k] as number, d = changeText(a, b, u); return { l, a: oneDecimal(a), b: `${oneDecimal(b)} ${u}`, d, fg: d === '持平' ? C.n300 : C.accent }; }),
    rgs: RANGES.map(([k, l]) => { const on = ui.rg === k; return { k, l, bd: on ? C.accent : C.divider, bg: on ? accentAlpha(14) : 'transparent', fg: on ? C.accent200 : C.n300 }; }),
    rgNone: !rg, rgEmpty: !!rg && !inR.length, rgHas: inR.length > 0,
    grid: inR.slice(0, ui.gridN).map(({ h, i }) => ({ i, photo: h.photo, d: photoDateLabel(h), tag: i === ia ? '左' : i === ib ? '右' : '' })),
    gridMore: inR.length > ui.gridN, gridMoreT: `加载更早的 ${Math.min(4, inR.length - ui.gridN)} 张`,
    count: rg ? `${inR.length} 张${inR.length > ui.gridN ? ' · 已显示 ' + ui.gridN + ' 张' : ''}` : `共 ${n} 张`,
    // 选照片 / 看大图
    pickOn: !!ui.pick, pickT: ui.pick === 'A' ? '选左边的照片' : '选右边的照片',
    pickList: H.map((h, i) => {
      const on = i === (ui.pick === 'A' ? ia : ib), dis = i === (ui.pick === 'A' ? ib : ia);
      return { i, photo: h.photo, d: photoDateLabel(h), k: photoDayLabel(h), w: `${oneDecimal(h.w)} kg`, bd: on ? C.accent : 'transparent', op: dis ? 0.35 : 1, dis };
    }).reverse().slice(0, ui.pickN),
    pickMore: ui.pickN < n, pickMoreT: `加载更早的 ${Math.min(6, n - ui.pickN)} 张`,
    viewOn: !!pv, viewT: pv ? `${photoDayLabel(pv)} · ${photoDateLabel(pv)}` : '', viewSub: pv ? `体重 ${oneDecimal(pv.w)} kg · 腰围 ${oneDecimal(pv.waist)} cm · 体脂约 ${oneDecimal(pv.bf)}%` : '',
    viewPhoto: pv ? pv.photo : '', viewIso: pv ? pv.iso : '',
    caretColor: C.n400
  };
}

Page(storePage({
  data: { modes: [], pres: [], cards: [], rgs: [], grid: [], pickList: [], split: 50, caretColor: C.n400 } as Record<string, any>,
  ui: null as unknown as PhotoUi,

  onLoad() { this.ui = { a: null, b: null, mode: 'side', split: 50, rg: null, gridN: 4, pick: null, pickN: 6, view: null }; },
  render() { update(this as any, buildView(this.ui, !!getState().supp.photo)); },
  setUi(patch: Partial<PhotoUi>) { Object.assign(this.ui, patch); this.render(); },

  onShoot() {
    shootPhoto().then(() => {
      setState(st => ({ supp: { ...st.supp, photo: true } }));
      notify('已保存', '照片只存在这台手机里');
      this.render();
    }).catch(() => {});
  },
  /** 点空的照片位：给那天补一张 */
  onSlot(e: WechatMiniprogram.TouchEvent) {
    const iso = e.currentTarget.dataset.iso as string;
    if (!iso) return;
    shootPhoto(iso).then(() => this.render()).catch(() => {});
  },
  onMode(e: WechatMiniprogram.TouchEvent) { this.setUi({ mode: e.currentTarget.dataset.k }); },
  onSplit(e: WechatMiniprogram.SliderChanging) { this.setUi({ split: Number(e.detail.value) }); },
  onPreset(e: WechatMiniprogram.TouchEvent) {
    const n = photoEntries().length || 1, i = Number(e.currentTarget.dataset.i);
    const p = [[0, n - 1], [Math.max(0, n - 5), n - 1], [Math.max(0, n - 2), n - 1]][i];
    this.setUi({ a: p[0], b: p[1] });
  },
  onRange(e: WechatMiniprogram.TouchEvent) { const k = e.currentTarget.dataset.k; this.setUi({ rg: this.ui.rg === k ? null : k, gridN: 4 }); },
  onGridMore() { this.setUi({ gridN: this.ui.gridN + 4 }); },
  onGrid(e: WechatMiniprogram.TouchEvent) { this.setUi({ view: Number(e.currentTarget.dataset.i) }); },

  onPickA() { this.setUi({ pick: 'A', pickN: 6 }); },
  onPickB() { this.setUi({ pick: 'B', pickN: 6 }); },
  onPickMore() { this.setUi({ pickN: this.ui.pickN + 6 }); },
  onPick(e: WechatMiniprogram.TouchEvent) {
    if (e.currentTarget.dataset.dis) return;
    const i = Number(e.currentTarget.dataset.i);
    this.setUi(this.ui.pick === 'A' ? { a: i, pick: null } : { b: i, pick: null });
  },
  onClose() { this.setUi({ pick: null, view: null }); },
  /** 下载照片：长按某张，或点「下载照片」 */
  onSaveOne(e: WechatMiniprogram.TouchEvent) {
    const p = e.currentTarget.dataset.p as string;
    if (p) saveToAlbum(p).then(ok => { if (ok) wx.showToast({ title: '已保存到相册', icon: 'success' }); });
  },
  /** 对比的两张一起存 */
  async onSavePair() {
    const d = (this as any).data, list = [d.aPhoto, d.bPhoto].filter((x: string, i: number, a: string[]) => x && a.indexOf(x) === i);
    let n = 0;
    for (const p of list) { if (await saveToAlbum(p)) n++; else break; }
    if (n) wx.showToast({ title: `已保存 ${n} 张到相册`, icon: 'success' });
  },
  onSetA() {
    const n = photoEntries().length, v = this.ui.view!, a = this.ui.a ?? 0, b = this.ui.b ?? n - 1;
    this.setUi({ a: v, b: v === b ? a : b, view: null });
  },
  onSetB() {
    const n = photoEntries().length, v = this.ui.view!, a = this.ui.a ?? 0, b = this.ui.b ?? n - 1;
    this.setUi({ b: v, a: v === a ? b : a, view: null });
  }
}));
