// 问 AI 教练：首次使用先看须知；回答结合目标、今天的计划和最近训练；涉及身体不适时额外提示就医
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import type { AppState } from '../../store/state';
import { aiLabel, askAi } from '../../services/ai';
import { C } from '../../utils/colors';
import { CHAT_SUGGESTIONS, CHAT_TERMS, GOALS, MEDICAL_RE } from '../../utils/constants';
import { dailyTargets } from '../../utils/nutrition';
import { CHAT_SYS, SYS } from '../../utils/prompts';
import { currentPlan, healthNote } from '../../utils/training';

/** 发给 AI 的用户资料（数据，不是指令） */
function contextOf(s: AppState): string {
  const p = s.profile, P = currentPlan(s), T = dailyTargets(s), g = GOALS.find(x => x[0] === p.goal);
  return `用户资料：${p.sex}，${p.age}岁，${p.height}cm，${p.weight}kg，目标${g ? g[1] : ''}。每日目标蛋白质${T.p}g、热量${T.kcal}kcal。今天计划：${P.day}日，${P.ex.map(e => e.name + (e.last[1].length ? ` 上次${e.last[0]}kg×${e.last[1].join('/')}` : '')).join('；')}。${healthNote(s).replace(/^；/, '')}`;
}

Page({
  data: { msgs: [], sugs: CHAT_SUGGESTIONS, terms: CHAT_TERMS.map((t, i) => ({ n: String(i + 1), t })), text: '', sendIcon: C.onAccent, scrollTo: '' } as Record<string, any>,
  ui: null as unknown as { text: string; busy: boolean; end: string },

  onLoad() { this.ui = { text: '', busy: false, end: '' }; connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), chat = s.chat || [];
    update(this as any, {
      gate: !s.chatAgreed, quota: aiLabel(s), has: chat.length > 0, empty: !chat.length && !this.ui.busy, busy: this.ui.busy,
      msgs: chat.map(m => ({ id: m.id, t: m.t, user: m.role === 'user', warn: !!m.warn, fg: m.err ? C.n400 : C.n100 })),
      sendOp: this.ui.text.trim() && !this.ui.busy ? 1 : 0.45
    });
    // 新消息出现后滚到底
    const end = `m${chat.length}-${this.ui.busy ? 1 : 0}`;
    if (this.ui.end !== end) { this.ui.end = end; this.setData({ scrollTo: '' }); this.setData({ scrollTo: 'end' }); }
  },

  onAgree() { setState({ chatAgreed: true }); },
  onBack() { wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/home/index' }) }); },
  onClear() { setState({ chat: [] }); },
  onInput(e: WechatMiniprogram.Input) { this.ui.text = e.detail.value; this.setData({ text: e.detail.value, sendOp: e.detail.value.trim() && !this.ui.busy ? 1 : 0.45 }); },
  onSug(e: WechatMiniprogram.TouchEvent) { this.send(e.currentTarget.dataset.q); },
  onSend() { this.send(this.ui.text); },
  async send(q: string) {
    const text = String(q || '').trim(), s = getState();
    if (!text || this.ui.busy) return;
    const id = Date.now(), warn = MEDICAL_RE.test(text);
    const hist = (s.chat || []).filter(m => !m.err).slice(-6).map(m => ({ role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant', content: m.t }));
    this.ui.text = '';
    this.ui.busy = true;
    this.setData({ text: '' });
    setState(st => ({ chat: [...(st.chat || []), { id, role: 'user', t: text }] }));
    let t: string, err = false;
    try {
      t = await askAi({ scene: 'chat', system: SYS + ' ' + CHAT_SYS, context: contextOf(s), messages: [...hist, { role: 'user', content: text }] });
    } catch (e) {
      t = (e as Error).message + '。可以到「我的 → AI 服务」检查设置。';
      err = true;
    }
    this.ui.busy = false;
    setState(st => ({ chat: [...(st.chat || []), { id: id + 1, role: 'ai' as const, t, warn: warn && !err, err }].slice(-40) }));
  }
});
