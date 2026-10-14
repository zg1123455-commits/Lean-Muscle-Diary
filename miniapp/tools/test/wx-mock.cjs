// 测试用的 wx 全局对象替身：只实现逻辑和桥接层会调用到的接口
const store = new Map();
const calls = [];
const noop = () => {};
global.wx = {
  __store: store, __calls: calls,
  getStorageSync: k => (store.has(k) ? store.get(k) : ''),
  setStorageSync: (k, v) => store.set(k, v),
  removeStorageSync: k => store.delete(k),
  getWindowInfo: () => ({ statusBarHeight: 47, windowWidth: 390 }),
  getMenuButtonBoundingClientRect: () => ({ top: 51, height: 32, left: 296 }),
  vibrateShort: o => calls.push(['vibrateShort', o]), vibrateLong: o => calls.push(['vibrateLong', o]),
  createInnerAudioContext: () => ({ play() { calls.push(['play']); }, stop: noop }),
  getNetworkType: o => o.success({ networkType: 'wifi' }),
  onNetworkStatusChange: noop, offNetworkStatusChange: noop,
  showToast: o => calls.push(['toast', o.title]),
  showModal: o => { calls.push(['modal', o.title]); o.success && o.success({ confirm: false }); },
  showActionSheet: noop,
  createSelectorQuery: () => ({ in() { return this; }, select() { return this; }, boundingClientRect(cb) { cb({ left: 11, top: 780, width: 368, height: 60 }); return this; }, exec: noop }),
  getFileSystemManager: () => ({ copyFileSync: noop, writeFileSync: noop, readFileSync: () => '', readFile: o => o.success({ data: '{}' }) }),
  env: { USER_DATA_PATH: 'wxfile://usr' },
  getAccountInfoSync: () => ({ miniProgram: { envVersion: 'develop' } }),
  exitMiniProgram: o => calls.push(['exit']),
  navigateTo: o => calls.push(['navigateTo', o.url]),
  createCameraContext: () => ({ takePhoto: o => o.success({ tempImagePath: 'wxfile://tmp/a.jpg' }) }),
  shareFileMessage: o => calls.push(['shareFile', o.fileName]),
  chooseMedia: o => o.success({ tempFiles: [{ tempFilePath: 'wxfile://tmp/p.jpg', size: 1000 }] }),
  chooseMessageFile: noop,
  login: o => o.success({ code: 'test-code' }),
  request: o => o.fail({ errMsg: 'request:fail' }),
  loadFontFace: noop
};
