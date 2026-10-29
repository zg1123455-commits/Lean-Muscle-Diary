// 顶部导航：状态栏占位 + 返回按钮 + 标题（右侧给微信胶囊按钮留出位置）；断网时下面显示提示条
import { getState, subscribe } from '../../store/index';
import { C } from '../../utils/colors';
import { oplog } from '../../services/oplog';

Component({
  options: { styleIsolation: 'apply-shared', virtualHost: true },
  properties: {
    title: { type: String, value: '' },
    /** 显示返回按钮 */
    back: { type: Boolean, value: false }
  },
  data: { statusBar: 20, navHeight: 44, capsuleSpace: 96, offline: false, iconColor: C.text, wifiColor: C.n300 },
  lifetimes: {
    attached() {
      // 每个页面都有导航栏：在这里记下打开了哪个页面（操作日志，见 services/oplog.ts）
      const ps = getCurrentPages(), cur = ps[ps.length - 1];
      oplog('页面', `${cur ? cur.route : ''} ${this.data.title || ''}`);
      const win = wx.getWindowInfo(), menu = wx.getMenuButtonBoundingClientRect();
      const sb = win.statusBarHeight || 20;
      this.setData({
        statusBar: sb,
        navHeight: menu && menu.top ? (menu.top - sb) * 2 + menu.height : 44,
        capsuleSpace: menu && menu.left ? win.windowWidth - menu.left + 8 : 96,
        offline: getState().offline
      });
      (this as any).unsub = subscribe(s => { if (s.offline !== this.data.offline) this.setData({ offline: s.offline }); });
    },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  methods: {
    onBack() {
      if (getCurrentPages().length > 1) wx.navigateBack();
      else wx.switchTab({ url: '/pages/home/index' });
    }
  }
});
