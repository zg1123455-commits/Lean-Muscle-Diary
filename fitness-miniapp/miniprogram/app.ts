// 小程序入口：启动时初始化全局状态和后台流程（登录、记录同步、跨天、周结算），见 services/boot.ts
import { checkDay, start } from './services/boot';
import { flushSave, getState, setState } from './store/index';
import { syncSteps } from './services/werun';
import { seedDemo } from './services/demo';
import { oplog } from './services/oplog';
import { flushRecords } from './services/record-sync';

App({
  /** 全局状态（开发调试、自动化测试时可以通过 getApp().store 读写） */
  store: { getState, setState },
  /** 开发版造测试数据：Console 里 getApp().seedDemo() （见 services/demo.ts） */
  seedDemo,

  onLaunch() {
    start();
  },
  onShow() {
    checkDay();
    // 从后台切回来：已授权微信运动时顺便同步步数（5 分钟内不重复）
    syncSteps('auto').catch(() => { /* 失败不打扰，首页点「步数」可看原因 */ });
  },
  onHide() {
    flushSave();
    flushRecords();
  },
  // 报错记到本机操作日志，意见反馈时可选附带
  onError(msg: string) {
    oplog('报错', msg.split('\n').slice(0, 2).join(' '));
  },
  onUnhandledRejection(r: { reason: unknown }) {
    const e = r && r.reason as any;
    oplog('报错', `未处理的异常 ${(e && (e.message || e.errMsg)) || String(e)}`);
  }
});
