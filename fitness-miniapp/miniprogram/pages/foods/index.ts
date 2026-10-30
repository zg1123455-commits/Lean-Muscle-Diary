// 食物库：搜索、按类别浏览，点一样食物看每 100 克和每份的成分，选份量加进篮子，几样合成一餐记下
import { addMeal, notify } from '../../store/actions';
import { cachedCatalog, loadCatalog, searchCatalog } from '../../services/catalog';
import type { FoodInfo } from '../../services/catalog';
import { C, chipColors } from '../../utils/colors';
import { haptic } from '../../utils/device';
import { oneDecimal } from '../../utils/format';
import { nutrientsOf, sumEstimates } from '../../utils/nutrition';
import type { Estimate } from '../../utils/nutrition';
import { MEAL_SLOTS } from '../../utils/constants';

const CATS = ['全部', '主食', '肉类', '水产', '蛋奶', '豆制品', '蔬菜', '水果', '坚果', '饮品', '零食调味'];
const NUTRIENTS: [keyof FoodInfo['per100'], string, string][] = [['kcal', '热量', 'kcal'], ['protein', '蛋白质', 'g'], ['fat', '脂肪', 'g'], ['carb', '碳水', 'g'], ['fiber', '膳食纤维', 'g']];

/** 篮子里的一样：食物、几份（unit = 份量序号，-1 = 按克）、克数 */
interface Chosen { code: string; name: string; unit: number; n: number; g: number }

Page({
  data: { q: '', cat: '全部', slot: '午餐', cats: [] as any[], list: [] as any[], empty: '', sel: null as any, basket: [] as any[], total: '', slots: [] as any[] },
  picks: [] as Chosen[],
  cur: null as null | { f: FoodInfo; unit: number; n: number; g: number },

  onLoad(q: Record<string, string>) {
    if (q.slot && MEAL_SLOTS.includes(q.slot)) this.setData({ slot: q.slot });
    this.render();
    loadCatalog('food').then(() => this.render());
  },
  render() {
    const { q, cat } = this.data, all = cachedCatalog('food');
    const list = searchCatalog('food', q, cat === '全部' ? '' : cat).slice(0, 80).map(f => ({
      code: f.code, name: f.name, sub: `${f.per100.kcal} kcal · 蛋白质 ${f.per100.protein} g / 100 克`, added: this.picks.some(p => p.code === f.code)
    }));
    const est = sumEstimates(this.picks.map(p => this.estimateOf(p)));
    this.setData({
      cats: CATS.map(c => ({ c, ...chipColors(c === cat, C.n400) })),
      slots: MEAL_SLOTS.map(l => ({ l, ...chipColors(l === this.data.slot, C.n400) })),
      list,
      empty: !all.length ? '食物库还没加载出来，联网后再进来看看' : list.length ? '' : '没找到，可以回饮食页直接写，让 AI 估算',
      basket: this.picks.map((p, i) => ({ i, t: `${p.name} ${this.amountText(p)}` })),
      total: this.picks.length ? `${est.kcal} kcal · 蛋白质 ${est.p} g · 纤维 ${est.fiber ?? 0} g` : ''
    });
  },
  food(code: string): FoodInfo | undefined { return cachedCatalog('food').find(f => f.code === code); },
  amountText(p: Chosen): string {
    const f = this.food(p.code);
    return p.unit >= 0 && f && f.units[p.unit] ? `${oneDecimal(p.n)} ${f.units[p.unit].u}` : `${Math.round(p.g)} 克`;
  },
  estimateOf(p: Chosen): Estimate { const f = this.food(p.code); return f ? nutrientsOf(f, p.g) : { p: 0, kcal: 0 }; },

  onQ(e: WechatMiniprogram.Input) { this.setData({ q: e.detail.value }); this.render(); },
  onCat(e: WechatMiniprogram.TouchEvent) { this.setData({ cat: e.currentTarget.dataset.c }); this.render(); },
  onSlot(e: WechatMiniprogram.TouchEvent) { this.setData({ slot: e.currentTarget.dataset.l }); this.render(); },

  // ── 选份量（食物详情）
  onOpen(e: WechatMiniprogram.TouchEvent) {
    const f = this.food(e.currentTarget.dataset.code);
    if (!f) return;
    const unit = f.units.length ? 0 : -1;
    this.cur = { f, unit, n: 1, g: unit >= 0 ? f.units[0].g : 100 };
    this.renderSel();
  },
  renderSel() {
    const c = this.cur;
    if (!c) { this.setData({ sel: null }); return; }
    const n = nutrientsOf(c.f, c.g);
    this.setData({
      sel: {
        name: c.f.name, sub: c.f.category + ((c.f.aliases || []).length ? ` · 也叫 ${c.f.aliases.join('、')}` : ''),
        per100: NUTRIENTS.map(([k, l, u]) => ({ l, v: `${c.f.per100[k]} ${u}` })),
        units: [...c.f.units.map((x, i) => ({ i, l: `${x.u}（${x.g} 克）`, ...chipColors(c.unit === i, C.n400) })), { i: -1, l: '按克', ...chipColors(c.unit < 0, C.n400) }],
        byGram: c.unit < 0, n: oneDecimal(c.n), g: Math.round(c.g),
        mine: NUTRIENTS.map(([k, l, u]) => ({ l, v: `${k === 'kcal' ? Math.round(n.kcal) : oneDecimal((n as any)[k === 'protein' ? 'p' : k])} ${u}` }))
      }
    });
  },
  onUnit(e: WechatMiniprogram.TouchEvent) {
    const c = this.cur!, i = Number(e.currentTarget.dataset.i);
    c.unit = i;
    if (i >= 0) { c.n = 1; c.g = c.f.units[i].g; }
    this.renderSel();
  },
  onStep(e: WechatMiniprogram.TouchEvent) {
    const c = this.cur!, d = Number(e.currentTarget.dataset.d);
    if (c.unit >= 0) { c.n = Math.max(0.5, Math.min(20, c.n + d * 0.5)); c.g = c.n * c.f.units[c.unit].g; } else c.g = Math.max(10, Math.min(2000, c.g + d * 10));
    haptic('faint');
    this.renderSel();
  },
  onGram(e: WechatMiniprogram.Input) {
    const v = Number(e.detail.value);
    if (this.cur && v > 0) { this.cur.g = Math.min(2000, v); this.renderSel(); }
  },
  onSelClose() { this.cur = null; this.renderSel(); },
  onPut() {
    const c = this.cur!;
    this.picks = [...this.picks.filter(p => p.code !== c.f.code), { code: c.f.code, name: c.f.name, unit: c.unit, n: c.n, g: c.g }];
    this.cur = null;
    haptic('faint');
    this.renderSel();
    this.render();
  },
  onRemove(e: WechatMiniprogram.TouchEvent) {
    this.picks = this.picks.filter((_, i) => i !== Number(e.currentTarget.dataset.i));
    this.render();
  },

  /** 篮子里的几样合成一餐记下（带脂肪、碳水、膳食纤维），回到饮食页 */
  onSave() {
    if (!this.picks.length) return;
    const est = sumEstimates(this.picks.map(p => this.estimateOf(p))), text = this.picks.map(p => `${p.name}${this.amountText(p)}`).join('、').slice(0, 200);
    addMeal(text, est.p, est.kcal, '食物库', this.data.slot, { fat: est.fat, carb: est.carb, fiber: est.fiber });
    this.picks = [];
    notify(`记到${this.data.slot}`, `${est.p} g 蛋白质 · ${est.kcal} kcal`);
    setTimeout(() => wx.navigateBack(), 300);
  }
});
