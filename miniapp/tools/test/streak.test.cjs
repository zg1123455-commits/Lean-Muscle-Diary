// 周结算（连续周数 + 保护卡）纯函数测试
const test = require('node:test');
const assert = require('node:assert');
const S = require('../../miniprogram/proto/streak.js');

test('连续 7 周 + 完成 → 8 周，保护卡 1→2，发卡', () => {
  const r = S.settleWeek({ weeks: 7, best: 7, cards: 1 }, { done: true });
  assert.deepEqual(r, { weeks: 8, best: 8, cards: 2, event: 'card' });
});
test('保护卡已满 2 张 + 完成 → 周数 +1，不发卡', () => {
  const r = S.settleWeek({ weeks: 7, best: 9, cards: 2 }, { done: true });
  assert.deepEqual(r, { weeks: 8, best: 9, cards: 2, event: 'done' });
});
test('连续 7 周、1 张卡 + 未完成 → 仍 7 周，卡 0', () => {
  const r = S.settleWeek({ weeks: 7, best: 7, cards: 1 }, { done: false });
  assert.deepEqual(r, { weeks: 7, best: 7, cards: 0, event: 'used' });
  assert.deepEqual(S.messageOf(r), ['保护卡生效', '已用 1 张保护卡，连续 7 周没断，剩 0 张']);
});
test('0 张卡 + 未完成 → 周数归 0，最长纪录不变', () => {
  const r = S.settleWeek({ weeks: 5, best: 9, cards: 0 }, { done: false });
  assert.deepEqual(r, { weeks: 0, best: 9, cards: 0, event: 'reset' });
  assert.deepEqual(S.messageOf(r), ['新的一周', '连续周数从这周重新算，之前的记录都在，最长 9 周']);
});
test('休息周 + 未完成 → 不变', () => {
  const r = S.settleWeek({ weeks: 5, best: 9, cards: 1 }, { done: false, rest: true });
  assert.deepEqual(r, { weeks: 5, best: 9, cards: 1, event: 'rest' });
  assert.equal(S.messageOf(r), null);
});
test('「再 Y 周送卡」= 4 − (连续周数 mod 4)；存满时不显示', () => {
  assert.deepEqual([0, 1, 3, 4, 7, 8].map(w => S.nextCardIn(w, 0)), [4, 3, 1, 4, 1, 4]);
  assert.equal(S.nextCardIn(5, 2), null);
});
test('旧数据没有保护卡字段 → 默认 1 张', () => {
  assert.equal(S.normalize({ weeks: 3, best: 5 }).cards, 1);
  assert.equal(S.normalize({ weeks: 3, best: 5, cards: 0 }).cards, 0);
});
test('提示文案不制造断签焦虑', () => {
  const all = [{ weeks: 3, best: 4, cards: 1, event: 'used' }, { weeks: 0, best: 4, cards: 0, event: 'reset' }, { weeks: 4, best: 4, cards: 2, event: 'card' }].map(S.messageOf).join('');
  assert.ok(!/会断|清零|断签/.test(all));
});
test('补结算：离开多周按周依次结算；首次只记下结算起点', () => {
  const first = S.catchUp({ weeks: 2, best: 2 }, '2026-10-12', () => { throw new Error('不应结算'); });
  assert.deepEqual(first, { state: { weeks: 2, best: 2, cards: 1, settled: '2026-10-05' }, events: [] });
  const wk = { '2026-09-21': { done: true }, '2026-09-28': { done: false }, '2026-10-05': { done: false, rest: true } };
  const r = S.catchUp({ weeks: 3, best: 3, cards: 1, settled: '2026-09-14' }, '2026-10-12', m => wk[m]);
  assert.deepEqual(r.events.map(e => e.event), ['card', 'used', 'rest']);
  assert.deepEqual(r.state, { weeks: 4, best: 4, cards: 1, settled: '2026-10-05' });
});
