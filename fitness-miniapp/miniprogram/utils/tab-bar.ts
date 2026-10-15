// 标签页上的弹层：微信自定义 tabBar 画在页面之上，弹层打开时要把它藏起来，否则会挡住弹层底部的按钮
export function setSheet(page: any, patch: Record<string, unknown>, keys: string[]): void {
  page.setData(patch);
  const d = page.data, open = keys.some(k => k.split('.').reduce((o: any, x) => (o ? o[x] : undefined), d));
  const bar = page.getTabBar && page.getTabBar();
  if (bar && bar.data.hidden !== open) bar.setData({ hidden: open });
}
