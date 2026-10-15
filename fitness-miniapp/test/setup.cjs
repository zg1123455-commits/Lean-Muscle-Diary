// 测试环境：模拟最少的 wx 接口（本机存储放内存里），固定「今天」，按编译目录加载模块
const path = require('node:path');
const mem = new Map();
globalThis.wx = {
  getStorageSync: k => (mem.has(k) ? mem.get(k) : ''),
  setStorageSync: (k, v) => { mem.set(k, v); },
  removeStorageSync: k => { mem.delete(k); },
  getStorageInfoSync: () => ({ keys: [...mem.keys()] }),
  getFileSystemManager: () => ({ writeFileSync() {}, copyFileSync() {}, readFileSync() { return ''; } }),
  getSystemInfoSync: () => ({ platform: 'devtools' }),
  getAccountInfoSync: () => ({ miniProgram: { envVersion: 'develop' } }),
  vibrateShort() {}, createInnerAudioContext: () => ({ play() {}, destroy() {} }),
  request() {}, login() {}, showToast() {}, env: { USER_DATA_PATH: '/tmp' }
};
const load = rel => require(path.join(process.env.MP_BUILD, rel));
const date = load('utils/date.js');
/** 固定「今天」：2026-10-15（周四） */
date.setNow(() => new Date(2026, 9, 15, 10, 0, 0));
module.exports = { load, mem };
