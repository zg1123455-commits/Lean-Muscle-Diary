// 启动：读上次缓存的后台配置（免费 AI 次数等），在逻辑模块加载前生效
const { setAiFree } = require('./runtime/shims.js');
const { config } = require('./services/config');

App({
  onLaunch() {
    if (config.cloud) wx.cloud.init({ env: config.cloud.env, traceUser: false });
    if (config.local) console.info('本地联调：请求', config.apiBase);
    try {
      const b = wx.getStorageSync('fit-boot');
      if (b && b.aiDailyFree) setAiFree(b.aiDailyFree);
      // 后台配置了字体地址时加载 Inter（与设计稿一致）；未配置则用系统字体
      if (b && b.fontUrl) wx.loadFontFace({ global: true, family: 'Inter', source: `url("${b.fontUrl}")`, scopes: ['webview', 'native'] });
    } catch (e) {}
    // 新版本发布后提示更新
    const um = wx.getUpdateManager();
    um.onUpdateReady(() => wx.showModal({ title: '有新版本', content: '重启后使用新版本', showCancel: false, success: () => um.applyUpdate() }));
  }
});
