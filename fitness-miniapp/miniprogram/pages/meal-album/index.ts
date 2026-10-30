// 饮食相册：拍照记餐时存下的照片，按日期分组；点开看大图和这一餐的估算，可以删掉照片（饮食记录保留）
import { mealPhotos, removeMealPhoto } from '../../utils/meal-photos';
import type { MealPhoto } from '../../utils/meal-photos';
import { fromIso, labelWithWeekday } from '../../utils/date';

Page({
  data: { groups: [] as any[], cur: null as null | (MealPhoto & { meta: string }), count: 0 },

  onShow() { this.render(); },
  render() {
    const by: Record<string, MealPhoto[]> = {};
    mealPhotos().forEach(x => { (by[x.date] = by[x.date] || []).push(x); });
    this.setData({
      count: mealPhotos().length,
      groups: Object.keys(by).sort().reverse().map(d => ({ d, l: labelWithWeekday(fromIso(d)), items: by[d] }))
    });
  },
  onOpen(e: WechatMiniprogram.TouchEvent) {
    const x = mealPhotos().find(y => y.id === e.currentTarget.dataset.id);
    if (!x) return;
    const meta = [x.p != null ? `蛋白质 ${x.p} g` : '', x.kcal != null ? `${x.kcal} kcal` : '', x.fiber ? `膳食纤维 ${x.fiber} g` : ''].filter(Boolean).join(' · ');
    this.setData({ cur: { ...x, meta } });
  },
  onClose() { this.setData({ cur: null }); },
  onBig() { if (this.data.cur) wx.previewImage({ urls: [this.data.cur.path] }); },
  onDelete() {
    const cur = this.data.cur;
    if (!cur) return;
    wx.showModal({
      title: '删除这张照片？', content: '只删照片，这一餐的饮食记录保留。', confirmText: '删除', confirmColor: '#e5484d',
      success: r => { if (r.confirm) { removeMealPhoto(cur.id); this.setData({ cur: null }); this.render(); } }
    });
  }
});
