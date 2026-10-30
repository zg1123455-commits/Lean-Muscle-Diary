const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { load } = require('./setup.cjs');

test('sha256 / HMAC 和 Node crypto 一致（接口签名用）', () => {
  const { sha256, hmacSha256, hex, utf8 } = load('services/sha256.js');
  for (const s of ['', 'abc', '中文 · 健身', 'x'.repeat(1000)]) {
    assert.equal(hex(sha256(utf8(s))), crypto.createHash('sha256').update(s, 'utf8').digest('hex'));
    assert.equal(hex(hmacSha256(utf8('key-密钥'), utf8(s))), crypto.createHmac('sha256', 'key-密钥').update(s, 'utf8').digest('hex'));
  }
});

test('日期：今天、周一、M/D 解析、补录日期', () => {
  const d = load('utils/date.js');
  assert.equal(d.todayIso(), '2026-10-15');
  assert.equal(d.thisMonday(), '2026-10-12');
  assert.equal(d.addDays('2026-10-15', -15), '2026-09-30');
  assert.equal(d.toIso(d.parseMonthDay('10/14 周三')), '2026-10-14');
  assert.equal(d.toIso(d.parseMonthDay('12/31')), '2025-12-31', '比明天还晚的日期算去年');
  assert.deepEqual(d.recentDays(2), ['10/14 周三', '10/13 周二']);
});

test('数字格式', () => {
  const f = load('utils/format.js');
  assert.equal(f.oneDecimal(65.20), '65.2');
  assert.equal(f.oneDecimal(60), '60');
  assert.equal(f.signed(-0.34), '−0.3');
  assert.equal(f.signed(1.5), '+1.5');
  assert.equal(f.thousands(10196), '10,196');
  assert.equal(f.thousands(-1234567), '-1,234,567');
  assert.equal(f.clampInt('abc', 0, 10), 0);
  assert.equal(f.clampInt(999, 0, 500), 500);
  assert.equal(f.stripMarkdown('**加重** 2.5 kg\n- 每组 5 下'), '加重 2.5 kg\n· 每组 5 下');
});

test('连续周：完成 +1，每 4 周送 1 张卡（最多 2 张），没完成先用卡，没卡从头算', () => {
  const s = load('utils/streak.js');
  assert.deepEqual(s.normalize(null), { weeks: 0, best: 0, cards: 1 });
  let r = s.settleWeek({ weeks: 3, best: 3, cards: 1 }, { done: true, rest: false });
  assert.deepEqual([r.weeks, r.cards, r.event], [4, 2, 'card']);
  r = s.settleWeek({ weeks: 7, best: 7, cards: 2 }, { done: true, rest: false });
  assert.deepEqual([r.weeks, r.cards, r.event], [8, 2, 'done'], '卡满了不再送');
  r = s.settleWeek({ weeks: 5, best: 5, cards: 1 }, { done: false, rest: false });
  assert.deepEqual([r.weeks, r.cards, r.event], [5, 0, 'used']);
  r = s.settleWeek({ weeks: 5, best: 9, cards: 0 }, { done: false, rest: false });
  assert.deepEqual([r.weeks, r.best, r.event], [0, 9, 'reset']);
  r = s.settleWeek({ weeks: 5, best: 5, cards: 0 }, { done: false, rest: true });
  assert.deepEqual([r.weeks, r.event], [5, 'rest'], '休息周不结算');
  assert.equal(s.nextCardIn(5, 1), 3);
  assert.equal(s.nextCardIn(5, 2), null);
});

test('连续周补结算：从上次结算的周一一直结算到本周之前', () => {
  const s = load('utils/streak.js');
  const first = s.catchUp({ weeks: 0, best: 0, cards: 1 }, '2026-10-12', () => ({ done: true, rest: false }));
  assert.equal(first.state.settled, '2026-10-05', '第一次只记下起点，不结算');
  assert.equal(first.events.length, 0);
  const r = s.catchUp({ weeks: 2, best: 2, cards: 1, settled: '2026-09-21' }, '2026-10-12', mon => ({ done: mon !== '2026-10-05', rest: false }));
  assert.deepEqual(r.events.map(e => e.event), ['done', 'used']);
  assert.deepEqual([r.state.weeks, r.state.cards, r.state.settled], [3, 0, '2026-10-05']);
});

test('折线图：坐标在画布内，选中点出提示框', () => {
  const { buildChart, CHART_W } = load('utils/chart.js');
  const d = load('utils/date.js');
  const rows = [['10/01', 40], ['10/08', 42.5], ['10/15', 45]].map(([l, v]) => ({ d: d.parseMonthDay(l), lbl: l, v }));
  const c = buildChart(rows, 'all', 2, r => `${r.v} kg`);
  const xs = c.pts.split(' ').map(p => +p.split(',')[0]);
  assert.ok(xs.every(x => x >= 0 && x <= CHART_W));
  assert.equal(c.n, 3);
  assert.equal(c.span, 15);
  assert.equal(c.tipOn, true);
  assert.equal(c.tip.t1, '45 kg');
  assert.match(c.tip.t2, /较上次 \+2\.5 kg/);
  assert.equal(buildChart(rows.slice(0, 1), 'all', null, String).pts, '', '不够 2 个点不出曲线');
});

test('器械与加重档位：只建议真实存在的重量', () => {
  const q = load('utils/equipment.js');
  assert.equal(q.guessEquip('上斜卧推'), 'dumbbell');
  assert.equal(q.guessEquip('哑铃卧推'), 'dumbbell');
  assert.equal(q.guessEquip('平板卧推'), 'barbell');
  assert.equal(q.guessEquip('史密斯深蹲'), 'smith');
  assert.equal(q.guessEquip('腿举'), 'machine');
  assert.equal(q.guessEquip('三头下压'), 'cable');
  assert.equal(q.guessEquip('引体向上'), 'body');
  const db = { name: '上斜卧推' }, bb = { name: '深蹲' }, mc = { name: '器械推胸' };
  assert.equal(q.nextWeight(db, 20), 22.5, '20 kg 哑铃下一档 22.5，不是 21');
  assert.equal(q.nextWeight(db, 8), 9, '10 kg 以下哑铃 1 kg 一档');
  assert.equal(q.nextWeight(db, 9), 10);
  assert.equal(q.prevWeight(db, 10), 9);
  assert.equal(q.snapWeight(db, 21), 20);
  assert.equal(q.nextWeight(bb, 60), 62.5);
  assert.equal(q.nextWeight(mc, 40), 45);
  assert.equal(q.nextWeight({ name: '上斜卧推', equip: 'barbell' }, 20), 22.5, '手动指定器械优先');
  assert.equal(q.bigJump(db, 20), true);
  assert.equal(q.bigJump(bb, 60), false);
});

test('每周安排：指定的星期练指定的训练日，没指定的按先后轮流；今天改练只对今天有效', () => {
  const t = load('utils/training.js');
  const plan = [{ day: '推' }, { day: '拉' }, { day: '腿' }];
  // 今天周四（3）
  const rot = { mode: 'rec', days: [0, 2, 4] };
  assert.deepEqual([0, 2, 4].map(wd => t.planIndexOn(rot, 3, wd)), [0, 1, 2]);
  assert.equal(t.planIndexOn(rot, 3, 3), -1);
  assert.deepEqual(t.dayCalc({ sched: rot, plan }), { rest: true, idx: 2, next: 4, d: [0, 2, 4] });
  const custom = { mode: 'custom', days: [0, 3, 4], map: { 3: 2, 4: 2 } };
  assert.equal(t.dayCalc({ sched: custom, plan }).idx, 2);
  assert.deepEqual(t.fullMap(custom, 3), { 0: 0, 3: 2, 4: 2 });
  // 训练日删少了：越界的对应改按轮流
  assert.equal(t.planIndexOn({ mode: 'custom', days: [3], map: { 3: 5 } }, 3, 3), 0);
  assert.deepEqual(t.dayCalc({ sched: rot, plan, pick: { day: '2026-10-15', idx: 1 } }), { rest: false, idx: 1, d: [0, 2, 4] });
  assert.equal(t.dayCalc({ sched: rot, plan, pick: { day: '2026-10-14', idx: 1 } }).rest, true);
});

test('训练日增删移动：每周安排跟着换算，今天要练的训练日没变就保留进度', () => {
  const { getState, setState } = load('store/index.js');
  const P = load('store/plan.js'), A = load('store/actions.js');
  // 今天周四；推 / 拉 / 腿 安排在周一、四、五
  P.applyTemplate('ppl');
  A.setWeekday(3, 1);
  A.setWeekday(2, -1);
  setState({ wSets: [[{ w: 40, r: 6 }], ...getState().wSets.slice(1)] });
  let s = getState();
  assert.deepEqual(s.sched.days, [0, 3, 4]);
  assert.equal(s.plan[s.dayIdx].day, '拉');
  P.moveDay(0, 1); // 推 ↔ 拉
  s = getState();
  assert.deepEqual(s.plan.map(d => d.day), ['拉', '推', '腿']);
  assert.equal(s.plan[s.dayIdx].day, '拉');
  assert.equal(s.wSets[0].length, 1, '今天还是练拉，已记的组保留');
  assert.equal(s.plan[s.sched.map[0]].day, '推');
  P.removeDay(0); // 删掉拉：今天改按轮流
  s = getState();
  assert.deepEqual(s.plan.map(d => d.day), ['推', '腿']);
  assert.equal(s.wSets[0].length, 0, '今天要练的训练日换了，进度清空');
  assert.equal(P.addDay('  手 臂 日 很 长 的 名字 '), 2);
  assert.equal(getState().plan[2].day, '手臂日很长的');
  A.pickToday(2);
  assert.equal(getState().plan[getState().dayIdx].day, '手臂日很长的');
  P.applyTemplate('ul');
  s = getState();
  assert.equal(s.plan.length, 4);
  assert.deepEqual(s.sched.days, [0, 1, 3, 4]);
  assert.equal(s.pick, null);
});
