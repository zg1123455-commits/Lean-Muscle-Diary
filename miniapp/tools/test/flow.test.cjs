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
  [path.join(MP, 'services/config')]: { config: { policyVersion: 1, apiBase: 'https://t' } },
  // 记录同步：测试里只记录调用，不发网络请求
  [path.join(MP, 'services/records')]: {
    ops: [],
    saveWorkout(w) { this.ops.push(['workout', w]); }, deleteWorkout(c) { this.ops.push(['workoutDel', c]); },
    saveMeal(m) { this.ops.push(['meal', m]); }, deleteMeal(c) { this.ops.push(['mealDel', c]); },
    saveBody(b) { this.ops.push(['body', b]); }, flush: async () => {}, pending: () => 0,
    loadAll: async () => ({ workouts: [], meals: [], body: [] })
  }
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
  assert.ok(!page.data.celebrateEl, '引导完成不再弹庆祝层');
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
  // wuNowTxt 只在热身时出现（模板里也只在 wuPending 下引用）
  const ignore = new Set(['true', 'false', 'null', 'svg', 'u', 'password', 'wuNowTxt', ...loopVars]);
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

const recs = stubs[path.join(MP, 'services/records')];
const Shim = require(path.join(MP, 'runtime/shims.js'));
// 每个测试从全新安装开始：清掉本地存储（含还没落盘的写入）
const clean = () => { Shim.flushStorage(); wx.__store.clear(); };
const Data = require(path.join(MP, 'proto/data.js'));

test('新用户是空白的：没有示例饮食、训练历史、积分', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  const { page, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'history' });
  await tick(5);
  assert.equal(logic.state.meals.length, 0);
  assert.equal(logic.state.sess.length, 0);
  assert.equal(logic.state.game.xp, 0);
  assert.deepEqual(logic.state.ckDays, []);
  assert.equal(logic.state.ck.done, false);
  assert.equal(page.data.isHistoryCold, true, '进步页显示新用户引导');
  logic.unmount();
});

test('练完自动保存训练，历史里出现这次训练', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  recs.ops.length = 0;
  const { page, tap, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  await tap('hStart');
  for (let guard = 0; guard < 80 && !logic.state.wFin; guard++) {
    if (page.data.wuPending) await tap('wuSkipGo'); else await tap('wOnPrimary');
    if (page.data.feelAskOn) await tap(d => d.feelChips[1].pick);
    if (page.data.celebrateEl) logic.setState({ celebrate: null });
  }
  await tick(20);
  const saved = recs.ops.filter(o => o[0] === 'workout');
  assert.equal(saved.length, 1, '保存了一次');
  const w = saved[0][1];
  assert.equal(w.date, Data.todayIso());
  assert.ok(w.exercises.length >= 5 && w.exercises.every(e => e.sets.length > 0));
  assert.equal(logic.state.sess.length, 1);
  assert.equal(logic.state.sess[0].id, w.clientId);
  assert.equal(logic.state.coldN, 1);
  logic.unmount();
});

test('训练录入：热身 → 组标签 → 删除一组 → 切换全部动作', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  const { page, tap, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  await tap('hStart');
  if (page.data.wuPending) {
    assert.ok(/kg × \d+/.test(page.data.wuNowTxt), '热身显示这组重量和次数');
    assert.ok(/^完成热身 \d$/.test(page.data.wPrimary));
    await tap('wuSkipGo');
  }
  assert.equal(page.data.wHint, '第一次做，先用轻重量');
  const n = page.data.wChips.length;
  assert.ok(n >= 2 && page.data.wChips[0].l === '这一组' && page.data.wChips[1].bs === 'dashed');
  await tap('wOnPrimary');
  if (page.data.feelAskOn) await tap(d => d.feelChips[1].pick);
  logic.setState({ celebrate: null }); await tick(5);
  assert.equal(page.data.wChips[0].done, true, '做完的组变成实心标签');
  assert.ok(/ × \d+$/.test(page.data.wChips[0].l));
  await tap(d => d.wChips[0].del);
  assert.equal(page.data.wChips[0].done, false, '点标签删掉这组');
  await tap('tvSwitch');
  assert.equal(page.data.tvList, true);
  assert.equal(page.data.tvSwitchTxt, '回到单个动作');
  logic.unmount();
});

test('记一餐 → 同步；删掉 → 同步删除', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  recs.ops.length = 0;
  const { logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'diet' });
  await tick(5);
  logic.addMeal('鸡胸肉150克 米饭一碗', 40, 500, '本地估算');
  await tick(10);
  const m = recs.ops.find(o => o[0] === 'meal');
  assert.ok(m && m[1].protein === 40 && m[1].slot);
  logic.setState(st => ({ meals: st.meals.filter(x => x.id !== st.meals[0].id), celebrate: null }));
  await tick(10);
  assert.ok(recs.ops.some(o => o[0] === 'mealDel' && o[1] === m[1].clientId));
  logic.unmount();
});

test('身体数据：改过的才提交，沿用的上次体重不算今天的测量', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  recs.ops.length = 0;
  const { logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home', body: { water: 0, weight: 66, sleep: null, steps: null, cardio: null, bf: null, waist: null, chest: null, arm: null }, bodyBase: { weight: 66 } });
  await tick(1700);
  assert.equal(recs.ops.filter(o => o[0] === 'body').length, 0, '只是沿用，不提交');
  logic.setState(st => ({ body: Object.assign({}, st.body, { weight: 65.6, sleep: 7.5 }) }));
  await tick(1700);
  const b = recs.ops.filter(o => o[0] === 'body').pop();
  assert.ok(b && b[1].weight === 65.6 && b[1].sleep === 7.5);
  logic.unmount();
});

test('跨天：清空前一天的训练和饮食，保留本周打卡记录', async () => {
  clean();
  const { logic } = boot();
  const y = new Date(Date.now() - 864e5), yi = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  logic.setState({ privacy: true, onboarded: true, day: yi, meals: [{ id: 5, slot: '早餐', text: 'x', p: 1, kcal: 1, by: '' }], wFin: true, ck: { done: true }, ckDays: [yi] });
  await tick(5);
  logic.checkDay();
  await tick(10);
  assert.equal(logic.state.day, Data.todayIso());
  assert.equal(logic.state.meals.length, 0);
  assert.equal(logic.state.wFin, false);
  assert.deepEqual(logic.state.ck, { done: false });
  assert.deepEqual(logic.state.ckDays, [yi], '本周打卡天数保留');
  logic.unmount();
});

test('有真实记录时各页面都能正常渲染', async () => {
  clean();
  const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const E = (name, w, reps) => ({ name, lo: 4, hi: 6, big: true, sets: reps.map(r => ({ w, r, f: '刚好' })) });
  Data.setAll({
    workouts: [1, 3, 8, 10, 15, 30, 40].map((n, i) => ({ clientId: 'w' + n, date: d(n), dayName: '推', planIndex: 0, kcal: 300, durationMin: 60, exercises: [E('平板卧推', 41 - i, [6, 6, 5]), E('深蹲', 56 - i, [6, 6, 6])] })),
    meals: [{ clientId: 'm', date: d(1), slot: '晚餐', text: '牛肉面', protein: 30, kcal: 600 }],
    body: [5, 3, 1].map((n, i) => ({ date: d(n), weight: 66 - i * 0.3, waist: 80 - i, sleep: 7 }))
  });
  const { page, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home' });
  await tick(5);
  for (const sc of ['home', 'train', 'diet', 'history', 'report', 'pr', 'photo', 'hxBody', 'hxLog', 'me', 'meGame', 'mePlan']) {
    logic.go(sc, 'home');
    await tick(5);
  }
  logic.go('history');
  await tick(5);
  assert.equal(page.data.isHistory, true, '记录够了，不再显示新用户引导');
  assert.ok(page.data.hxPts && !/NaN/.test(page.data.hxPts), '卧推曲线有数据');
  assert.ok(page.data.prMain.some(p => p.n === '深蹲'));
  assert.equal(logic.state.plan[0].ex.find(e => e.name === '平板卧推').last[0], 41, '上次 = 1 天前的 41 kg');
  logic.unmount();
});

test('休息日点「去打卡」弹出打卡面板', async () => {
  const { page, tap, logic } = boot();
  await tick(10);
  await tap('pvAgree');
  await tap(d => d.gOpts[0].pick);
  await tap('obNext'); await tap('obNext'); await tap('obNext');
  const wd = require(path.join(MP, 'proto/data.js')).todayWd();
  logic.setState({ sched: Object.assign({}, logic.state.sched, { days: [0, 1, 2, 3, 4, 5, 6].filter(d => d !== wd).slice(0, 3) }) });
  await tick(5);
  assert.equal(page.data.ckCardOn, true, '休息日显示打卡卡片');
  assert.equal(page.data.ckSheetOn, false, '休息日不自动弹');
  await tap('ckOpen');
  assert.equal(page.data.ckSheetOn, true, '点去打卡后弹出面板');
  assert.equal(page.data.ckCardOn, false);
  logic.unmount();
});

test('打卡改版：点卡片才打开、任一项即可打卡、改状态只保存、练完自动打卡', async () => {
  clean();
  Data.setAll({ workouts: [], meals: [], body: [] });
  Data.ready = true;
  const { page, tap, logic } = boot();
  const wd = Data.todayWd();
  logic.setState({ privacy: true, onboarded: true, screen: 'home', ck: { done: false }, ckDays: [], sched: Object.assign({}, logic.state.sched, { days: [wd, (wd + 2) % 7, (wd + 4) % 7] }) });
  await tick(5);
  assert.equal(page.data.ckSheetOn, false, '打开首页不自动弹');
  assert.equal(page.data.ckCardT, '今天怎么样？');
  assert.equal(page.data.ckCardSub, '本周已打卡 0 天 · 记一下状态，或练完自动打卡');
  assert.ok(/^连续 \d+ 周按计划完成 · 保护卡 \d 张/.test(page.data.hStreak));
  await tap('ckOpen');
  assert.equal(page.data.ckSheetOn, true);
  assert.equal(page.data.ckBtn, '先记一项状态');
  await tap(d => d.ckRows[0].opts[1].on);
  assert.equal(page.data.ckAi, '已经可以打卡。再补齐另外几项，AI 会按今天的状态调整重量。');
  assert.equal(page.data.ckBtn, '打卡');
  await tap('ckGo');
  assert.equal(logic.state.ck.done, true);
  assert.deepEqual(logic.state.ckDays, [Data.todayIso()]);
  const c = logic.state.celebrate;
  assert.ok(c && c.unit === '本周训练' && /^0 \/ 3$/.test(c.num));
  assert.ok(/^本周再练 3 次，连续就到 \d+ 周$/.test(c.mile.l), c.mile.l);
  assert.equal(c.week.filter(d => d.on).length, 1);
  logic.setState({ celebrate: null }); await tick(5);
  assert.equal(page.data.ckStreakDone, '今天已打卡 · 本周 1 天');
  await tap('ckUndo');
  assert.equal(page.data.ckBtn, '保存修改');
  await tap('ckGo');
  assert.equal(logic.state.ck.done, true, '改状态不影响打卡');
  assert.equal(logic.state.ckDays.length, 1);
  // 稍后再记：不说「会断」
  logic.setState({ ck: { done: false }, ckDays: [] }); await tick(5);
  await tap('ckOpen'); await tap('ckLaterGo');
  assert.equal(page.data.ckSheetOn, false);
  assert.ok(!/断|清零/.test(JSON.stringify(logic.state.toast)));
  // 练完训练自动打卡
  logic.setState({ wFin: true }); await tick(10);
  assert.equal(logic.state.ck.done, true, '练完自动打卡');
  assert.deepEqual(logic.state.ckDays, [Data.todayIso()]);
  logic.unmount();
});

test('打开小程序时结算上周：按计划完成 → 连续周数 +1，满 4 周送保护卡', async () => {
  clean();
  const S = require(path.join(MP, 'proto/streak.js')), lastMon = S.addDays(Data.thisMonday(), -7);
  const w = (d, i) => ({ clientId: 'w' + i, date: S.addDays(lastMon, d), dayName: '推', planIndex: 0, kcal: 0, durationMin: 0, exercises: [{ name: '平板卧推', lo: 6, hi: 8, big: true, sets: [{ w: 40, r: 8, f: '' }] }] });
  Data.setAll({ workouts: [w(0, 1), w(2, 2), w(4, 3)], meals: [], body: [] });
  Data.ready = true;
  const { page, logic } = boot();
  logic.setState({ privacy: true, onboarded: true, screen: 'home', sched: Object.assign({}, logic.state.sched, { days: [0, 2, 4] }), game: Object.assign({}, logic.state.game, { weeks: 3, best: 3, cards: 1, settled: S.addDays(lastMon, -7) }) });
  logic.setState(st => logic.derived(st), () => logic.flushStreakNote());
  await tick(700);
  assert.equal(logic.state.toast && logic.state.toast.t, '送你 1 张保护卡');
  assert.equal(logic.state.game.weeks, 4);
  assert.equal(logic.state.game.cards, 2);
  assert.equal(logic.state.game.settled, lastMon);
  assert.equal(page.data.hStreak, '连续 4 周按计划完成 · 保护卡 2 张');
  logic.unmount();
});
