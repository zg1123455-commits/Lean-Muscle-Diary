// 问 AI 教练：首次使用先看须知；回答结合目标、今天的计划和饮食，以及服务器上最近的训练、饮食、身体记录；涉及身体不适时额外提示就医。
// 每次对话单独保存（只在手机里），可以开新对话、翻历史对话
import { getState, setState } from '../../store/index';
import { appendChat, currentChat, newChat, openChat, removeChat } from '../../store/chat';
import { storePage, update } from '../../store/connect';
import type { AppState } from '../../store/state';
import { aiLabel, askAi } from '../../services/ai';
import { C } from '../../utils/colors';
import { CHAT_SUGGESTIONS, CHAT_TERMS, GOALS, MEDICAL_RE } from '../../utils/constants';
import { dailyTargets, mealTotals } from '../../utils/nutrition';
import { fromIso, labelWithWeekday, toIso } from '../../utils/date';
import { CHAT_SYS, SYS } from '../../utils/prompts';
import { currentPlan, healthNote } from '../../utils/training';

/** 发给 AI 的用户资料（数据，不是指令） */
function contextOf(s: AppState): string {
  const p = s.profile, P = currentPlan(s), T = dailyTargets(s), g = GOALS.find(x => x[0] === p.goal);
  const t = mealTotals(s), meals = s.meals.filter(m => m.p != null).map(m => `${m.slot} ${m.text}（蛋白质 ${m.p} g、${m.kcal} kcal）`).join('；');
  return `用户资料：${p.sex}，${p.age}岁，${p.height}cm，${p.weight}kg，目标${g ? g[1] : ''}。每日目标蛋白质${T.p}g、热量${T.kcal}kcal。今天计划：${P.day}日，${P.ex.map(e => e.name + (e.last[1].length ? ` 上次${e.last[0]}kg×${e.last[1].join('/')}` : '')).join('；')}。今天已吃：${meals || '还没记'}，合计蛋白质 ${t.p} g、${t.kcal} kcal。${healthNote(s).replace(/^；/, '')}`;
}

Page(storePage({
  data: { msgs: [], sugs: CHAT_SUGGESTIONS, terms: CHAT_TERMS.map((t, i) => ({ n: String(i + 1), t })), text: '', sendIcon: C.onAccent, scrollTo: '' } as Record<string, any>,
  ui: null as unknown as { text: string; busy: boolean; end: string; histOpen: boolean },

  onLoad() { this.ui = { text: '', busy: false, end: '', histOpen: false }; },
  render() {
    const s = getState(), cur = currentChat(), chat = cur ? cur.msgs : [];
    update(this as any, {
      gate: !s.chatAgreed, quota: aiLabel(s), has: chat.length > 0, empty: !chat.length && !this.ui.busy, busy: this.ui.busy,
      title: cur ? cur.title : '新对话', histN: s.chats.length,
      hist: this.ui.histOpen ? s.chats.map(c => ({ id: c.id, t: c.title, d: `${labelWithWeekday(fromIso(toIso(new Date(c.at))))} · ${c.msgs.length} 条`, on: c.id === s.chatId })) : [],
      histOpen: this.ui.histOpen,
      msgs: chat.map(m => ({ id: m.id, t: m.t, user: m.role === 'user', warn: !!m.warn, fg: m.err ? C.n400 : C.n100 })),
      sendOp: this.ui.text.trim() && !this.ui.busy ? 1 : 0.45
    });
    // 新消息出现后滚到底
    const end = `m${chat.length}-${this.ui.busy ? 1 : 0}`;
    if (this.ui.end !== end) { this.ui.end = end; this.setData({ scrollTo: '' }); this.setData({ scrollTo: 'end' }); }
  },

  onAgree() { setState({ chatAgreed: true }); },
  onBack() { wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/home/index' }) }); },
  /** 开新对话；之前的对话留在历史里 */
  onNew() { if (!this.ui.busy) newChat(); },
  onHist() { this.ui.histOpen = !this.ui.histOpen; this.render(); },
  onOpenChat(e: WechatMiniprogram.TouchEvent) { this.ui.histOpen = false; openChat(e.currentTarget.dataset.id); },
  onDelChat(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id as string;
    wx.showModal({ title: '删除这次对话？', content: '只删手机里的这段记录。', confirmText: '删除', confirmColor: '#e5484d', success: r => { if (r.confirm) { removeChat(id); this.render(); } } });
  },
  onInput(e: WechatMiniprogram.Input) { this.ui.text = e.detail.value; this.setData({ text: e.detail.value, sendOp: e.detail.value.trim() && !this.ui.busy ? 1 : 0.45 }); },
  onSug(e: WechatMiniprogram.TouchEvent) { this.send(e.currentTarget.dataset.q); },
  onSend() { this.send(this.ui.text); },
  async send(q: string) {
    const text = String(q || '').trim(), s = getState();
    if (!text || this.ui.busy) return;
    const id = Date.now(), warn = MEDICAL_RE.test(text);
    const cur = currentChat(), hist = (cur ? cur.msgs : []).filter(m => !m.err).slice(-6).map(m => ({ role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant', content: m.t }));
    this.ui.text = '';
    this.ui.busy = true;
    this.setData({ text: '' });
    const chatId = appendChat({ id, role: 'user', t: text });
    let t: string, err = false;
    try {
      t = await askAi({ scene: 'chat', system: SYS + ' ' + CHAT_SYS, context: contextOf(s), messages: [...hist, { role: 'user', content: text }] });
    } catch (e) {
      t = (e as Error).message + '。可以到「我的 → AI 服务」检查设置。';
      err = true;
    }
    this.ui.busy = false;
    appendChat({ id: id + 1, role: 'ai', t, warn: warn && !err, err }, chatId);
  }
}));
