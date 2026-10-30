// 动作库：搜索、按部位筛选；点进去看步骤和示意图
import { cachedCatalog, loadCatalog, searchCatalog } from '../../services/catalog';
import type { ExerciseInfo } from '../../services/catalog';
import { C, chipColors } from '../../utils/colors';
import { EQUIPS } from '../../utils/equipment';

const PARTS = ['全部', '胸', '背', '肩', '腿', '臂', '核心'];

Page({
  data: { q: '', part: '全部', parts: [] as any[], list: [] as any[], empty: '', loading: true },

  onLoad() {
    this.render();
    loadCatalog('exercise').then(() => this.setData({ loading: false }, () => this.render()));
  },
  render() {
    const { q, part } = this.data, all = cachedCatalog('exercise');
    const list = searchCatalog('exercise', q, part === '全部' ? '' : part).map((x: ExerciseInfo) => ({
      code: x.code, name: x.name, img: x.images[0] || '',
      sub: `${x.category} · ${EQUIPS[x.equip as keyof typeof EQUIPS]?.l || x.equip} · ${x.level}`, big: x.big
    }));
    this.setData({
      parts: PARTS.map(p => ({ p, ...chipColors(p === part, C.n400) })),
      list,
      empty: this.data.loading && !all.length ? '正在加载动作库…' : !all.length ? '动作库还没加载出来，联网后再进来看看' : list.length ? '' : '没有找到这个动作，换个说法试试'
    });
  },
  onQ(e: WechatMiniprogram.Input) { this.setData({ q: e.detail.value }); this.render(); },
  onPart(e: WechatMiniprogram.TouchEvent) { this.setData({ part: e.currentTarget.dataset.p }); this.render(); },
  onOpen(e: WechatMiniprogram.TouchEvent) { wx.navigateTo({ url: `/pages/exercise/index?code=${e.currentTarget.dataset.code}` }); }
});
