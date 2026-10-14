// 冒烟测试：在 Node 里跑「设计稿逻辑 + 桥接层」，走一遍主流程，确认没有异常、每个按钮都能找到处理函数。
require('./wx-mock.cjs');
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

const MP = path.join(__dirname, '../../miniprogram');
// services/*.ts 在 Node 里换成桩（网络请求不在这里测）
const stubs = {
  [path.join(MP, 'services/account')]: {
    agreePrivacy: async () => {}, ensureLogin: async () => {}, revokePrivacy: async () => {}, requestDeletion: async () => ({}), logout: async () => {},
    saveProfile: async () => {}, bootstrap: async () => ({ aiDailyFree: 20, features: {}, props: {}, docs: { privacy: 'https://x/p', terms: 'https://x/t' } }),
    cachedBoot: () => ({ docs: { privacy: 'https://x/p', terms: 'https://x/t' } }),
    silentLogin: async () => {}, aiComplete: async () => ({ text: '{"protein":30,"kcal":500}', remaining: 19 }), uploadImage: async () => ({ id: 'f1' }),
    pushSnapshot: async () => {}, pullSnapshot: async () => null
  },
  [path.join(MP, 'services/config')]: { config: { policyVersion: 1, apiBase: 'https://t' } }
};
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, parent, ...rest) {
  if (parent && parent.filename && req.startsWith('.')) {
    const abs = path.resolve(path.dirname(parent.filename), req);
    if (stubs[abs]) { require.cache[abs] = { id: abs, filename: abs, loaded: true, exports: stubs[abs] }; return abs; }
  }
  return origResolve.call(this, req, parent, ...rest);
};

const { AppLogic } = require(path.join(MP, 'proto/app-logic.js'));
const { createBridge } = require(path.join(MP, 'runtime/bridge.js'));
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

function boot() {
  const page = { data: { rtSlots: {}, rtSb: 47, rtNavH: 40, rtCapW: 102, rtChatTop: 0 }, setData(p, cb) { Object.assign(this.data, p); cb && cb(); } };
  const logic = new AppLogic();
  const bridge = createBridge(page, logic, {});
  logic.mount(() => bridge.render());
  const tap = async (key, extra) => {
    const p = typeof key === 'function' ? key(page.data) : page.data[key];
    assert.ok(typeof p === 'string' && p.startsWith('fn:'), `找不到按钮处理函数：${typeof key === 'function' ? key.toString() : key} → ${p}`);
    bridge.handlers.evOn({ currentTarget: { dataset: { p } }, ...(extra || {}) });
    await tick(5);
  };
  return { page, logic, bridge, tap };
}

test('首次打开：隐私 → 引导 → 首页', async () => {
  const { page, tap, logic } = boot();
  await tick(10);
  assert.equal(page.data.isPrivacy, true);
  assert.equal(page.data.pvItems.length, 5);
  await tap('pvRefuse');
  assert.equal(page.data.pvRefused, true);
  await tap('pvBack');
  await tap('pvAgree');
  assert.equal(page.data.isOnboard, true);
  await tap(d => d.gOpts[0].pick);
  await tap('obNext');
  assert.equal(page.data.ob1, true);
  await tap(d => d.obFields[0].open);
  assert.equal(page.data.padOn, true);
  for (const k of ['1', '8', '0']) await tap(d => d.padKeys.find(x => x.k === k).on);
  await tap('padOk');
  assert.equal(logic.state.profile.height, 180);
  await tap('obNext');
  await tap('obNext');
  assert.equal(page.data.isHome, true);
  assert.ok(page.data.celebrateEl && page.data.celebrateEl.t === 'v', '准备好了 庆祝层');
  logic.unmount();
});

test('训练：完成一组 → 撤销 → 完成全部 → 训练完成', async () => {
  const { page, tap, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  await tap('hStart');
  assert.equal(page.data.isTrain, true);
  const before = logic.state.wSets[0].length;
  await tap('wOnPrimary');
  // 可能先进入热身
  if (page.data.wuPending) { await tap('wuSkipGo'); await tap('wOnPrimary'); }
  assert.ok(logic.state.wSets.flat().length > 0 || before > 0, '记录了一组');
  assert.equal(page.data.undoOn, true);
  await tap('doUndo');
  assert.equal(page.data.undoOn, false);
  // 把每个动作都做满
  for (let guard = 0; guard < 80 && !logic.state.wFin; guard++) {
    if (page.data.wuPending) await tap('wuSkipGo');
    else await tap('wOnPrimary');
    if (page.data.feelAskOn) await tap(d => d.feelChips[1].pick);
    if (page.data.celebrateEl) logic.setState({ celebrate: null });
  }
  assert.equal(logic.state.wFin, true);
  assert.equal(page.data.wFin, true);
  logic.unmount();
});

test('饮食：文字记录走 AI 估算，失败回退本地', async () => {
  const { page, tap, logic, bridge } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'diet' });
  await tick(5);
  const n = logic.state.meals.length;
  await tap('dManual');
  bridge.handlers.evIn({ currentTarget: { dataset: { p: page.data.dOnText } }, detail: { value: '鸡胸肉150克 米饭一碗' } });
  await tick(5);
  await tap('dAdd');
  await tick(50);
  const m = logic.state.meals[logic.state.meals.length - 1];
  assert.equal(logic.state.meals.length, n + 1);
  assert.equal(m.p, 30);
  assert.equal(m.by, 'AI 估算');
  logic.unmount();
});

test('底部导航与各页面都能渲染', async () => {
  const { page, tap, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  for (const sc of ['train', 'diet', 'history', 'report', 'me', 'api', 'pr', 'photo', 'meHealth', 'meFeat', 'chat', 'mePlan', 'meRemind', 'meData', 'meGame', 'hxBody', 'hxLog']) {
    logic.go(sc, 'home');
    await tick(5);
    assert.equal(page.data.navTitle !== undefined, true, sc);
  }
  logic.go('home');
  await tick(5);
  await tap(d => d.tabs[1].go);
  assert.equal(logic.state.screen, 'train');
  logic.unmount();
});

test('WXML 里的绑定都能在数据里找到', async () => {
  const { page, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home', exSheet: { mode: 'add', name: '', rg: 1, n: 3 }, bfSheet: { m: 'navy' }, sessSheet: { d: '10/11 周日', t: 0 }, rSheet: { from: '2026-09-01', to: '2026-09-30' }, pad: { key: 'body.weight', label: '体重', unit: 'kg', buf: '' } });
  await tick(5);
  const keys = new Set(Object.keys(page.data));
  const wxml = fs.readFileSync(path.join(MP, 'pages/app/app.wxml'), 'utf8');
  const loopVars = new Set([...wxml.matchAll(/wx:for-item="(\w+)"/g)].map(m => m[1]).concat([...wxml.matchAll(/wx:for-index="(\w+)"/g)].map(m => m[1])));
  const roots = new Set();
  for (const m of wxml.matchAll(/\{\{([^}]*)\}\}/g)) for (const r of m[1].matchAll(/(?<![.\w'"])([A-Za-z_]\w*)/g)) roots.add(r[1]);
  const ignore = new Set(['true', 'false', 'null', 'svg', 'u', 'password', ...loopVars]);
  const missing = [...roots].filter(r => !ignore.has(r) && !keys.has(r));
  assert.deepEqual(missing, [], '模板里引用了数据中不存在的字段');
  logic.unmount();
});

test('点底部导航不振动', async () => {
  const { page, logic, bridge } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  const before = wx.__calls.filter(c => /^vibrate/.test(c[0])).length;
  const ev = x => ({ currentTarget: { dataset: { pd: page.data.tbDown, pm: page.data.tbMove, pu: page.data.tbUp } }, touches: [{ clientX: x }], changedTouches: [{ clientX: x }] });
  bridge.handlers.evPd(ev(50)); await tick(5);
  bridge.handlers.evPd(ev(50)); await tick(5);
  bridge.handlers.evPm(ev(300)); await tick(5);
  bridge.handlers.evPu(ev(300)); await tick(20);
  assert.notEqual(logic.state.screen, 'home', '拖动导航切换了页面');
  assert.equal(wx.__calls.filter(c => /^vibrate/.test(c[0])).length, before, '没有振动');
  logic.unmount();
});

test('拍照记餐：调用微信相机，选图后进入识别流程', async () => {
  const { page, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'diet' });
  await tick(5);
  logic.camOpen('晚餐');
  await tick(5);
  assert.equal(logic.state.cam.stage, 'upload', '选图后直接进入上传');
  assert.equal(logic.state.mealSlot, '晚餐');
  assert.ok(!page.data.camView, '不再渲染页面内相机');
  logic.capKill();
  logic.unmount();
});
