// 写 / 改一条手记（单独一页，不用弹层）：页面切换完才弹键盘，键盘只把底部一栏顶上去、不推整页；打字时不 setData，所以不卡。
// 没保存就返回：新写的内容留作草稿，下次打开还在
import { notify } from '../../store/actions';
import { DIARY_MAX, MOODS, newDiaryId, saveDiary } from '../../store/diary';
import { records } from '../../store/records';
import type { DiaryRecord } from '../../store/records';
import { todayIso } from '../../utils/date';
import { haptic } from '../../utils/device';

const DRAFT_KEY = 'fit-diary-draft';

Page({
  data: { title: '写一条手记', init: '', focus: false, kb: 0, max: DIARY_MAX, moods: [] as { i: number; e: string; on: boolean }[] },
  ui: null as unknown as { id: string; isNew: boolean; text: string; mood: number | null; saved: boolean; timer: number },

  onLoad(q: Record<string, string>) {
    const old = q.id ? records.diary.find(x => x.clientId === q.id) : null;
    let draft: { text: string; mood: number | null } | null = null;
    if (!old) { try { draft = wx.getStorageSync(DRAFT_KEY) || null; } catch (e) { /* 没有草稿 */ } }
    const src = old || draft;
    this.ui = { id: old ? old.clientId : newDiaryId(), isNew: !old, text: src ? src.text : '', mood: src ? src.mood : null, saved: false, timer: 0 };
    this.setData({ title: old ? '改手记' : '写一条手记', init: this.ui.text, moods: this.moodRows() });
  },
  /** 页面切换动画结束后再弹键盘，两个动画不抢 */
  onReady() { this.ui.timer = setTimeout(() => this.setData({ focus: true }), 320) as unknown as number; },
  onUnload() {
    clearTimeout(this.ui.timer);
    if (!this.ui.isNew || this.ui.saved) return;
    try {
      if (this.ui.text.trim()) wx.setStorageSync(DRAFT_KEY, { text: this.ui.text, mood: this.ui.mood });
      else wx.removeStorageSync(DRAFT_KEY);
    } catch (e) { /* 草稿存不了不影响 */ }
  },
  moodRows() { return MOODS.map((e, i) => ({ i, e, on: this.ui.mood === i })); },

  onText(e: WechatMiniprogram.Input) { this.ui.text = e.detail.value; },
  onKeyboard(e: WechatMiniprogram.CustomEvent) { this.setData({ kb: e.detail.height || 0 }); },
  onMood(e: WechatMiniprogram.TouchEvent) {
    const i = Number(e.currentTarget.dataset.i);
    this.ui.mood = this.ui.mood === i ? null : i;
    haptic('faint');
    this.setData({ moods: this.moodRows() });
  },
  /** 保存；改了正文时之前的 AI 整理作废 */
  onSave() {
    const text = this.ui.text.trim();
    if (!text) { notify('写点什么', '一句话也行'); return; }
    const old = records.diary.find(x => x.clientId === this.ui.id), same = old && old.text === text;
    const d: DiaryRecord = { clientId: this.ui.id, date: old ? old.date : todayIso(), text, mood: this.ui.mood, tags: same ? old!.tags : [], summary: same ? old!.summary : null, advice: same ? old!.advice : null };
    saveDiary(d);
    this.ui.saved = true;
    try { if (this.ui.isNew) wx.removeStorageSync(DRAFT_KEY); } catch (e) { /* 下次还会显示草稿 */ }
    haptic('faint');
    wx.navigateBack();
  }
});
