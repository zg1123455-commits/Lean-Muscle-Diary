// 小程序入口：启动时初始化全局状态和后台流程（登录、记录同步、跨天、周结算），见 services/boot.ts
import { checkDay, start } from './services/boot';
import { flushSave, getState, setState } from './store/index';

App({
  /** 全局状态（开发调试、自动化测试时可以通过 getApp().store 读写） */
  store: { getState, setState },

  onLaunch() {
    start();
  },
  onShow() {
    checkDay();
  },
  onHide() {
    flushSave();
  }
});
