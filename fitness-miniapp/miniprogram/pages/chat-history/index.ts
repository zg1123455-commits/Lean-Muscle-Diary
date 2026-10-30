// 历史对话：按今天 / 昨天 / 日期分组，可搜索；点一次对话回到问 AI 教练接着聊。删除点两次（第一次变成「确认删除」）
import { getState } from '../../store/index';
import { newChat, openChat, removeChat } from '../../store/chat';
import { storePage, update } from '../../store/connect';
import { labelWithWeekday, toIso } from '../../utils/date';

const DAY_MS = 86400000;
const hm = (d: Date): string => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
/** 分组名：今天、昨天，更早写日期 */
function groupOf(at: number): string {
  const d = new Date(at), iso = toIso(d), now = Date.now();
  if (iso === toIso(new Date(now))) return '今天';
  if (iso === toIso(new Date(now - DAY_MS))) return '昨天';
  return labelWithWeekday(d);
}

Page(storePage({
  data: { groups: [] } as Record<string, any>,
  ui: null as unknown as { q: string; del: string },

  onLoad() { this.ui = { q: '', del: '' }; },
  render() {
    const s = getState(), q = this.ui.q.trim(), groups: { g: string; rows: unknown[] }[] = [];
    s.chats
      .filter(c => !q || c.msgs.some(m => m.t.includes(q)))
      .forEach(c => {
        const g = groupOf(c.at), last = c.msgs[c.msgs.length - 1];
        let grp = groups.find(x => x.g === g);
        if (!grp) groups.push(grp = { g, rows: [] });
        grp.rows.push({ id: c.id, t: c.title, last: last ? (last.role === 'user' ? '我：' : 'AI：') + last.t.replace(/\s+/g, ' ') : '', tm: hm(new Date(c.at)), n: `${c.msgs.length} 条`, on: c.id === s.chatId, del: this.ui.del === c.id });
      });
    update(this as any, { groups, total: s.chats.length, empty: !groups.length, emptyT: s.chats.length ? '没有找到相关对话' : '还没有历史对话' });
  },

  onSearch(e: WechatMiniprogram.Input) { this.ui.q = e.detail.value; this.ui.del = ''; this.render(); },
  onOpen(e: WechatMiniprogram.TouchEvent) { openChat(e.currentTarget.dataset.id); wx.navigateBack(); },
  onNew() { newChat(); wx.navigateBack(); },
  onDel(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id as string;
    if (this.ui.del !== id) { this.ui.del = id; this.render(); return; }
    this.ui.del = '';
    removeChat(id);
  },
  /** 点别处取消待确认的删除 */
  onTapBg() { if (this.ui.del) { this.ui.del = ''; this.render(); } }
}));
