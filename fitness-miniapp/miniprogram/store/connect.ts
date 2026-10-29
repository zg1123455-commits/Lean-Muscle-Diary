// 页面 / 组件和全局状态的连接：
//   Page(storePage({...}))  页面用：自动在 onLoad / onShow / onHide / onUnload 里连接、刷新、断开，标签页还会高亮底部标签
//   connect(page)    组件或特殊页面在初始化时调用：状态变化时，页面可见就重新 render()
//   disconnect(page) 对应的卸载时调用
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

/**
 * 连接全局状态的页面。页面的 onLoad / onShow / onHide / onUnload 只写自己的逻辑，连接和刷新由这里补上：
 * onLoad 之后连接；onShow 先刷新、是标签页时高亮底部标签；onHide、onUnload 停止刷新。
 */
export function storePage<TData extends WechatMiniprogram.Page.DataOption, TCustom extends WechatMiniprogram.Page.CustomOption>(
  def: WechatMiniprogram.Page.Options<TData, TCustom>
): WechatMiniprogram.Page.Options<TData, TCustom> {
  const { onLoad, onShow, onHide, onUnload } = def as any;
  return Object.assign(def, {
    onLoad(this: any, q: Record<string, string | undefined>) { if (onLoad) onLoad.call(this, q); connect(this); },
    onShow(this: any) {
      setVisible(this, true);
      const bar = this.getTabBar && this.getTabBar(), url = '/' + this.route;
      if (bar && bar.data.tabs.some((t: { url: string }) => t.url === url)) bar.select(url);
      if (onShow) onShow.call(this);
    },
    onHide(this: any) { setVisible(this, false); if (onHide) onHide.call(this); },
    onUnload(this: any) { disconnect(this); if (onUnload) onUnload.call(this); }
  });
}
