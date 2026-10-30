// AI 对话的历史：每次对话单独保存（只在手机里），最多留 30 次，每次最多 40 条消息
import { getState, setState } from './index';
import type { ChatMessage, ChatSession } from './state';

const MAX_SESSIONS = 30;
const MAX_MSGS = 40;

/** 正在看的那次对话（新对话时为空） */
export const currentChat = (): ChatSession | null => getState().chats.find(c => c.id === getState().chatId) || null;

/** 开新对话（发出第一句时才真正存下） */
export function newChat(): void { setState({ chatId: '' }); }
export function openChat(id: string): void { setState({ chatId: id }); }
export function removeChat(id: string): void {
  setState(s => ({ chats: s.chats.filter(c => c.id !== id), chatId: s.chatId === id ? '' : s.chatId }));
}

/** 往当前对话里加一条；还没有对话时用这句话当标题新建一次。返回对话 ID */
export function appendChat(m: ChatMessage, chatId = getState().chatId): string {
  const s = getState(), cur = s.chats.find(c => c.id === chatId);
  const next: ChatSession = cur
    ? { ...cur, at: Date.now(), msgs: [...cur.msgs, m].slice(-MAX_MSGS) }
    : { id: 'c' + m.id, title: m.t.slice(0, 20), at: Date.now(), msgs: [m] };
  setState({ chats: [next, ...s.chats.filter(c => c.id !== next.id)].slice(0, MAX_SESSIONS), chatId: next.id });
  return next.id;
}
