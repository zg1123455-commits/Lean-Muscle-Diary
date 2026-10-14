// 真实数据推导：曲线、上次重量、连续周数、周期、报告统计、常吃
const test = require('node:test');
const assert = require('node:assert');
const Data = require('../../miniprogram/proto/data.js');

Data.setNow(() => new Date(2026, 9, 14, 9)); // 2026-10-14 周三
const W = (date, day, ex) => ({ clientId: 'c' + date + day, date, dayName: day, planIndex: 0, kcal: 300, durationMin: 60, exercises: ex });
const E = (name, w, reps, big = true) => ({ name, lo: 4, hi: 6, big, sets: reps.map(r => ({ w, r, f: '' })) });

test('曲线至少 2 次才出现；上次重量取今天之前最近一次', () => {
  Data.setAll({ workouts: [W('2026-10-05', '推', [E('平板卧推', 37.5, [6, 6, 5])]), W('2026-10-12', '推', [E('平板卧推', 40, [6, 5, 5]), E('三头下压', 20, [12, 12], false)]), W('2026-10-14', '推', [E('平板卧推', 41, [5, 5, 4])])], meals: [], body: [] });
  assert.deepEqual(Object.keys(Data.HIST), ['平板卧推']);
  assert.deepEqual(Data.HIST['平板卧推'].map(x => x[1]), [37.5, 40, 41]);
  assert.deepEqual(Data.lastOf({ name: '平板卧推', big: true }), [40, [6, 5, 5]], '今天的训练不算「上次」');
  assert.deepEqual(Data.lastOf({ name: '深蹲', big: true }), [20, []], '没练过用起始重量');
  assert.equal(Data.bestOf('平板卧推'), 41);
  assert.equal(Data.sessList()[0].d, '10/14 周三');
  assert.equal(Data.sessList()[0].ex[0][1], '41 × 5·5·4');
});

test('连续按计划完成的周数', () => {
  const ws = [];
  // 9/21、9/28、10/5 三周各练 3 次；本周（10/12）只练 1 次不算断
  ['2026-09-21', '2026-09-23', '2026-09-25', '2026-09-28', '2026-09-30', '2026-10-02', '2026-10-05', '2026-10-07', '2026-10-09', '2026-10-12'].forEach(d => ws.push(W(d, '推', [E('深蹲', 50, [6])])));
  Data.schedCount = 3;
  Data.setAll({ workouts: ws });
  assert.deepEqual(Data.weekStreak(), { weeks: 3, best: 3 });
  assert.equal(Data.CYC.cur, '第 1 周期 · 第 4 周');
  assert.match(Data.CYC.h, /本周期已练 10 次/);
});

test('报告统计、常吃、每周测量都来自真实记录', () => {
  Data.setAll({
    workouts: [W('2026-10-13', '拉', [E('硬拉', 60, [6, 6, 6])])],
    meals: [{ clientId: 'm1', date: '2026-10-13', slot: '晚餐', text: '牛肉面一碗', protein: 32, kcal: 650 }, { clientId: 'm2', date: '2026-10-14', slot: '早餐', text: '鸡蛋两个', protein: 12, kcal: 140 }],
    body: [{ date: '2026-10-10', weight: 66, waist: 80 }, { date: '2026-10-14', weight: 65.4, waist: 79 }]
  });
  assert.deepEqual(Data.R_SAMPLE.w[0], ['1 次', '22 g', '−0.6 kg']);
  assert.match(Data.R_SAMPLE.w[1][0][1], /7 天里练了 1 次，共 3 组，总容量 1,080 kg/);
  assert.deepEqual(Data.FAV[2].slice(0, 2), ['昨天晚餐', '牛肉面一碗']);
  assert.equal(Data.FAV[0][0], '常吃 · 1 次');
  assert.equal(Data.PH_HIST.length, 2);
  assert.deepEqual(Data.PH_DIFF[1], ['腰围', '80 cm', '79 cm', '−1 cm']);
  assert.deepEqual(Data.BW, [66, 65.4]);
});

test('完全没有记录时不会出错', () => {
  Data.setAll({ workouts: [], meals: [], body: [] });
  assert.deepEqual(Data.HIST, {});
  assert.equal(Data.CYC.cur, '第 1 周期 · 还没开始');
  assert.equal(Data.FAV.length, 4);
  assert.equal(Data.R_SAMPLE.d1[0][2], '未记录');
  assert.equal(Data.parseMD('12/31').getFullYear(), 2025, '跨年：12/31 是去年');
});
