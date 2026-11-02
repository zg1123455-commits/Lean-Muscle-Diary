// 手记：随手记训练感受和身体状态（按月分组、按标签筛选）；写完可以让 AI 整理成标签、一句总结和一条建议
import { getState } from '../../store/index';
import { notify } from '../../store/actions';
import { DIARY_MAX, DIARY_TAGS, MOODS, newDiaryId, removeDiary, saveDiary, tidyDiary } from '../../store/diary';
import { records } from '../../store/records';
import type { DiaryRecord } from '../../store/records';
import { aiReady, needLogin } from '../../services/ai';
import { goLogin } from '../../services/boot';
import { C, chipColors } from '../../utils/colors';
import { DEFAULT_FEATURES } from '../../utils/constants';
import { fromIso, labelWithWeekday, todayIso } from '../../utils/date';
import { haptic } from '../../utils/device';

Page({
  data: { tag: '', tags: [] as any[], groups: [] as any[], empty: '', editing: null as null | { id: string; text: string; mood: number | null; isNew: boolean }, moods: [] as any[], max: DIARY_MAX, busy: '' },

  onLoad(q: Record<string, string>) { if (q.new) this.onNew(); },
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
      empty: records.diary.length ? (list.length ? '' : '这个标签下还没有手记') : '记一句今天练得怎么样、睡得好不好、哪里酸。写多了回头看，能看出自己的规律。',
      moods: MOODS.map((e, i) => ({ i, e, on: this.data.editing ? this.data.editing.mood === i : false }))
    });
  },
  onTag(e: WechatMiniprogram.TouchEvent) { this.setData({ tag: e.currentTarget.dataset.t }); this.render(); },

  // ── 写 / 改
  onNew() { this.setData({ editing: { id: newDiaryId(), text: '', mood: null, isNew: true } }); this.render(); },
  onEdit(e: WechatMiniprogram.TouchEvent) {
    const d = records.diary.find(x => x.clientId === e.currentTarget.dataset.id);
    if (d) { this.setData({ editing: { id: d.clientId, text: d.text, mood: d.mood, isNew: false } }); this.render(); }
  },
  onText(e: WechatMiniprogram.Input) { this.setData({ 'editing.text': e.detail.value }); },
  onMood(e: WechatMiniprogram.TouchEvent) { const i = Number(e.currentTarget.dataset.i); this.setData({ 'editing.mood': this.data.editing!.mood === i ? null : i }); haptic('faint'); this.render(); },
  onCancel() { this.setData({ editing: null }); },
  /** 保存；改了正文时之前的 AI 整理作废 */
  onSave() {
    const ed = this.data.editing!, text = ed.text.trim();
    if (!text) { notify('写点什么', '一句话也行'); return; }
    const old = records.diary.find(x => x.clientId === ed.id), same = old && old.text === text;
    const d: DiaryRecord = { clientId: ed.id, date: old ? old.date : todayIso(), text, mood: ed.mood, tags: same ? old!.tags : [], summary: same ? old!.summary : null, advice: same ? old!.advice : null };
    saveDiary(d);
    haptic('faint');
    this.setData({ editing: null });
    this.render();
  },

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
