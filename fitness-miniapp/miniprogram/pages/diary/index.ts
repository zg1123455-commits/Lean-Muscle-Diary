// 手记：随手记训练感受和身体状态（按月分组、按标签筛选）；写完可以让 AI 整理成标签、一句总结和一条建议
import { getState } from '../../store/index';
import { notify } from '../../store/actions';
import { DIARY_TAGS, MOODS, removeDiary, tidyDiary } from '../../store/diary';
import { records } from '../../store/records';
import { aiReady, needLogin } from '../../services/ai';
import { goLogin } from '../../services/boot';
import { C, chipColors } from '../../utils/colors';
import { DEFAULT_FEATURES } from '../../utils/constants';
import { fromIso, labelWithWeekday } from '../../utils/date';
import { haptic } from '../../utils/device';

Page({
  data: { tag: '', tags: [] as any[], groups: [] as any[], empty: '', busy: '' },

  onShow() { this.render(); },

  render() {
    const { tag } = this.data, list = records.diary.filter(d => !tag || d.tags.includes(tag)), months: Record<string, any[]> = {};
    const aiOn = ({ ...DEFAULT_FEATURES, ...getState().feat, ...getState().remoteFeat } as Record<string, boolean>).ai !== false;
    list.forEach(d => {
      const m = d.date.slice(0, 7);
      (months[m] = months[m] || []).push({
        id: d.clientId, day: labelWithWeekday(fromIso(d.date)), text: d.text, mood: d.mood != null ? MOODS[d.mood] : '',
        tags: d.tags, summary: d.summary, advice: d.advice, canTidy: aiOn && !d.summary, busy: this.data.busy === d.clientId
      });
    });
    this.setData({
      tags: ['', ...DIARY_TAGS].map(t => ({ t, l: t || '全部', ...chipColors(t === tag, C.n400) })),
      groups: Object.keys(months).map(m => ({ m, l: `${+m.slice(0, 4)} 年 ${+m.slice(5)} 月`, items: months[m] })),
      empty: records.diary.length ? (list.length ? '' : '这个标签下还没有手记') : '记一句今天练得怎么样、睡得好不好、哪里酸。写多了回头看，能看出自己的规律。'
    });
  },
  onTag(e: WechatMiniprogram.TouchEvent) { this.setData({ tag: e.currentTarget.dataset.t }); this.render(); },

  // ── 写 / 改（单独一页）
  onNew() { wx.navigateTo({ url: '/pages/diary-edit/index' }); },
  onEdit(e: WechatMiniprogram.TouchEvent) { wx.navigateTo({ url: `/pages/diary-edit/index?id=${encodeURIComponent(e.currentTarget.dataset.id)}` }); },

  async onTidy(e: WechatMiniprogram.TouchEvent) {
    const d = records.diary.find(x => x.clientId === e.currentTarget.dataset.id);
    if (!d || this.data.busy) return;
    if (needLogin()) { goLogin(); return; }
    if (!aiReady()) { notify('还没配置 AI', '在「我的 → AI 服务」里设置后再整理'); return; }
    this.setData({ busy: d.clientId });
    this.render();
    try {
      await tidyDiary(d);
      haptic('faint');
    } catch (err: any) {
      notify('整理失败', (err && err.message) || '稍后再试');
    }
    this.setData({ busy: '' });
    this.render();
  },
  onDelete(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id as string;
    wx.showModal({
      title: '删除这条手记？', content: '删除后不能恢复。', confirmText: '删除', confirmColor: '#e5484d',
      success: r => { if (r.confirm) { removeDiary(id); this.render(); } }
    });
  }
});
