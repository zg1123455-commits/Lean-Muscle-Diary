// 页面 / 组件和全局状态的连接：
//   connect(page)    在 onLoad 里调用：状态变化时，页面可见就重新 render()
//   disconnect(page) 在 onUnload 里调用
//   update(page, view) 只把有变化的字段 setData 出去（视图数据较大时减少传输）
import { subscribe } from './index';

interface Connected {
  render(): void;
  setData(d: Record<string, unknown>): void;
  __unsub?: () => void;
  __visible?: boolean;
  __last?: Record<string, string>;
}

export function connect(page: Connected): void {
  page.__visible = true;
  page.__unsub = subscribe(() => { if (page.__visible) page.render(); });
}

export function disconnect(page: Connected): void {
  if (page.__unsub) page.__unsub();
}

/** 页面 onShow / onHide 时调用 */
export function setVisible(page: Connected, visible: boolean): void {
  page.__visible = visible;
  if (visible) page.render();
}

export function update(page: Connected, view: Record<string, unknown>): void {
  const last = page.__last || (page.__last = {}), patch: Record<string, unknown> = {};
  Object.keys(view).forEach(k => {
    const v = view[k], s = typeof v === 'function' ? '' : JSON.stringify(v);
    if (last[k] !== s) { last[k] = s; patch[k] = v; }
  });
  if (Object.keys(patch).length) page.setData(patch);
}
