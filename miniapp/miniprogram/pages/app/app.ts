// 唯一主页面：承载设计稿的全部界面（与原型一样在页面内切换「今天 / 训练 / 饮食 / 进步 / 我的」）
const { AppLogic } = require('../../proto/app-logic.js');
const { createBridge } = require('../../runtime/bridge.js');
const { flushStorage, onSlot } = require('../../runtime/shims.js');

const SLOT_KEY = 'fit-slots';

Page({
  data: { rtSb: 20, rtNavH: 44, rtCapW: 96, rtChatTop: 0, rtSlots: {} as Record<string, string> },

  onLoad() {
    const win = wx.getWindowInfo(), menu = wx.getMenuButtonBoundingClientRect();
    const sb = win.statusBarHeight || 20;
    const navH = menu && menu.top ? (menu.top - sb) * 2 + menu.height : 44;
    let slots: Record<string, string> = {};
    try { slots = wx.getStorageSync(SLOT_KEY) || {}; } catch (e) {}
    const boot = (() => { try { return wx.getStorageSync('fit-boot') || null; } catch (e) { return null; } })();
    // 动作示意图由后台维护（tip-动作名），不让用户在这里替换
    if (boot && boot.tipImages) Object.keys(boot.tipImages).forEach(k => { slots['tip-' + k] = boot.tipImages[k]; });
    this.setData({ rtSb: sb, rtNavH: navH, rtCapW: menu && menu.left ? win.windowWidth - menu.left + 8 : 96, rtSlots: slots });

    const logic = new AppLogic(boot && boot.props);
    const bridge = createBridge(this, logic, {
      slotReadonly: (id: string) => id.indexOf('tip-') === 0,
      onSlots: (s: Record<string, string>) => { const own: Record<string, string> = {}; Object.keys(s).forEach(k => { if (k.indexOf('tip-') !== 0) own[k] = s[k]; }); wx.setStorageSync(SLOT_KEY, own); }
    });
    Object.assign(this, bridge.handlers, { logic, bridge });
    onSlot((id: string, path: string) => {
      const s = Object.assign({}, this.data.rtSlots, { [id]: path });
      this.setData({ rtSlots: s });
      const own: Record<string, string> = {};
      Object.keys(s).forEach(k => { if (k.indexOf('tip-') !== 0) own[k] = s[k]; });
      wx.setStorageSync(SLOT_KEY, own);
    });
    logic.mount(() => bridge.render());
  },

  onShow() { const l = (this as any).logic; if (l) l.checkDay(); },
  onHide() { flushStorage(); },
  onUnload() { (this as any).logic.unmount(); flushStorage(); },

  onShareAppMessage() { return { title: 'AI 健身助手 · 一次比一次多一点', path: '/pages/app/app' }; }
});
