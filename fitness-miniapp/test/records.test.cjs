const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./setup.cjs');

const { records } = load('store/records.js');
const { initialState } = load('store/state.js');
const W = (cid, date, ex) => ({ clientId: cid, date, dayName: '推', planIndex: 0, kcal: 0, durationMin: 50, exercises: ex });
const E = (name, sets, big = true) => ({ name, lo: big ? 4 : 8, hi: big ? 6 : 12, big, sets: sets.map(([w, r]) => ({ w, r, f: '' })) });

records.setAll({
  workouts: [
    W('a', '2026-10-01', [E('平板卧推', [[40, 6], [40, 6], [40, 5]])]),
    W('b', '2026-10-08', [E('平板卧推', [[42.5, 6], [42.5, 5]]), E('三头下压', [[10, 12]], false)]),
    W('c', '2026-10-14', [E('平板卧推', [[45, 5], [45, 5]])])
  ],
  meals: [
    { clientId: 'm1', date: '2026-10-14', slot: '午餐', text: '牛肉面', protein: 30, kcal: 600, source: 'AI' },
    { clientId: 'm2', date: '2026-10-14', slot: '晚餐', text: '鸡胸肉沙拉', protein: 40, kcal: 400, source: 'AI' },
    { clientId: 'm3', date: '2026-10-13', slot: '午餐', text: '牛肉面', protein: 30, kcal: 600, source: 'AI' }
  ],
  body: [
    { date: '2026-10-01', weight: 66, waist: 80, chest: null, bf: null, steps: null, sleep: 7, cardio: null, arm: null, neck: null, hip: null, water: null, energy: null, supp: null, pain: null, painLevel: null },
    { date: '2026-10-14', weight: 65.2, waist: 79, chest: null, bf: null, steps: null, sleep: 8, cardio: null, arm: null, neck: null, hip: null, water: null, energy: null, supp: null, pain: null, painLevel: null }
  ]
});

test('动作历史：每次训练取最大重量，至少 2 次才有曲线', () => {
  assert.deepEqual(records.hist['平板卧推'], [['10/1', 40, 6], ['10/8', 42.5, 6], ['10/14', 45, 5]]);
  assert.equal(records.hist['三头下压'], undefined);
  assert.equal(records.bestOf('平板卧推'), 45);
  assert.deepEqual(records.lastOf({ name: '平板卧推' }), [45, [5, 5]]);
  const { STARTER } = load('utils/constants.js');
  assert.deepEqual(records.lastOf({ name: '深蹲', big: true }), [STARTER['深蹲'], []], '没做过时用起始重量');
});

test('时间段汇总：只算区间内的训练、饮食、体重', () => {
  const [stats, secs] = records.summarize('2026-10-08', '2026-10-15', 8);
  assert.deepEqual(stats, ['2 次', '50 g', '0 kg']);
  assert.match(secs[0][1], /8 天里练了 2 次，共 5 组/);
  assert.match(secs[1][1], /记录了 2 天饮食，蛋白质日均 50 g/);
  const all = records.summarize('0000-00-00', '2026-10-15', 15);
  assert.equal(all[0][2], '−0.8 kg');
});

test('周期总结：从第一次训练那周开始，每 4 周一个周期', () => {
  const c = records.cycle;
  assert.equal(c.done, 3);
  assert.equal(c.planned, 12);
  assert.match(c.cur, /^第 1 周期 · 第 3 周$/);
  assert.deepEqual(c.pr, [['平板卧推', '40 → 45 kg']]);
  assert.deepEqual(c.big[0], ['体重', '−0.8', 'kg']);
});

test('照搬昨天 / 常吃：昨天同一餐优先，其次这一餐最常吃的', () => {
  assert.deepEqual(records.favorites[1], ['昨天午餐', '牛肉面', 30, 600]);
  assert.deepEqual(records.favorites[2], ['昨天晚餐', '鸡胸肉沙拉', 40, 400]);
});

test('进步页统计：按周分组、破纪录、个人纪录、新手阶段', () => {
  const { sessionWeeks, prRows, coldStart, weekSummary } = load('utils/progress.js');
  const s = { ...initialState(), sess: records.sessionList(), coldN: null };
  const weeks = sessionWeeks(s);
  assert.deepEqual(weeks.map(w => w.h), ['本周', '上周', '9月28日 那周']);
  assert.equal(weeks[0].items[0].pr, true, '比之前同类训练第一个动作更重');
  assert.equal(weekSummary(s).done, '1');
  const pr = prRows(s);
  assert.equal(pr.rows.find(r => r.n === '平板卧推').w, 45);
  const cold = coldStart({ ...s, coldN: 1 });
  assert.deepEqual(cold.steps.map(x => x.st), ['已完成', '还差 2 次', '还差 2 次训练']);
  assert.equal(cold.btn, '开始第 2 次训练');
});

test('体检摘要只带异常指标和已采纳的调整', () => {
  const { healthNote } = load('utils/training.js');
  const s = { ...initialState(), health: { name: 'x', at: '', adj: { 1: 'ok' }, items: [['尿酸', '472', '偏高'], ['血糖', '5.0', '正常']], tips: [['少喝啤酒', ''], ['多喝水', '']] } };
  assert.equal(healthNote(s), '；体检：尿酸偏高；按体检要求：多喝水');
  assert.equal(healthNote({ ...s, health: null }), '');
});

test('下次目标：20 kg 哑铃上斜卧推 3×6 → 先加次数，不出现 21 kg', () => {
  const t = load('utils/training.js');
  const e = { name: '上斜卧推', lo: 4, hi: 6, n: 3, big: true, last: [20, [6, 6, 6]] };
  const sets = [{ w: 20, r: 6, f: '刚好' }, { w: 20, r: 6, f: '刚好' }, { w: 20, r: 6, f: '刚好' }];
  const txt = t.nextTarget(e, sets);
  assert.match(txt, /20 kg 每组冲 7 下/);
  assert.match(txt, /22\.5 kg/);
  assert.doesNotMatch(txt, /21 kg/);
  const done8 = sets.map(x => ({ ...x, r: 8 }));
  assert.match(t.nextTarget(e, done8), /22\.5 kg × 4/, '做到上限 +2 后换下一对');
  const bar = { name: '深蹲', lo: 4, hi: 6, n: 3, big: true, last: [60, [6, 6, 6]] };
  assert.match(t.nextTarget(bar, sets.map(x => ({ ...x, w: 60 }))), /62\.5 kg × 4/);
});
