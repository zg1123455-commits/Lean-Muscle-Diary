// 由 tools/dc2wxml.mjs 从「健身助手 原型 v12.dc.html」抽取，请勿手改。
// 设计稿里的交互逻辑原样保留；浏览器专有 API 由 ../runtime/shims.js 提供小程序实现。
/* eslint-disable */
const Shim = require('../runtime/shims.js');
const { React, DCLogic, localStorage, navigator, window, document, FileReader, requestAnimationFrame, cancelAnimationFrame } = Shim;

const KEY = 'fitlog-proto-v8';
const SWAP = {
  '上斜卧推': [['上斜哑铃卧推', .4, '每只手'], ['器械上斜推胸', 1]], '平板卧推': [['哑铃卧推', .4, '每只手'], ['史密斯卧推', .9], ['器械推胸', 1]],
  '杠铃肩推': [['哑铃肩推', .4, '每只手'], ['器械肩推', 1]], '深蹲': [['史密斯深蹲', .9], ['腿举', 2], ['高脚杯深蹲', .4]],
  '硬拉': [['罗马尼亚硬拉', .8], ['六角杠硬拉', 1]], '引体向上': [['高位下拉', 0], ['辅助引体向上', 0, '自重减辅助']], '杠铃划船': [['坐姿划船', 1], ['单臂哑铃划船', .4, '每只手']],
  '侧平举飞鸟': [['绳索侧平举', .8], ['器械侧平举', 1.5]], '三头下压': [['绳索过头臂屈伸', .8], ['窄距俯卧撑', 0]], '后束飞鸟': [['器械反向飞鸟', 2], ['绳索后束飞鸟', 1]],
  '面拉': [['后束飞鸟', .4], ['弹力带面拉', 0]], '二头弯举': [['锤式弯举', 1], ['绳索弯举', 1.5]], '卷腹': [['悬垂举腿', 0], ['平板支撑', 0, '每组 40 秒']], '臀桥': [['杠铃臀推', 1.2], ['器械臀推', 1]]
};
const FEELS = ['轻松', '刚好', '力竭'];
const FAV = [['昨天早餐', '鸡蛋两个 牛奶一杯 燕麦', 20, 380], ['常吃 · 12 次', '鸡胸肉150克 米饭一碗 西兰花', 42, 440], ['昨天晚餐', '牛肉150克 面一碗 青菜', 42, 630], ['练后常吃', '酸奶 蛋白粉一勺 香蕉', 35, 320]];
const PHOTO_S = [['番茄炒蛋 米饭一碗 炒青菜', 22, 620], ['宫保鸡丁 米饭一碗', 35, 780], ['牛肉面一碗 卤蛋', 32, 650]];
const CYC = { cur: '第 2 周期 · 第 4 周', curSub: '还剩 6 天 · 完成 +200', k: '第 1 周期 · 8月24日 – 9月20日', h: '4 周练了 12 次，一次没落', stats: [['训练', '12 / 12 次', '完成率 100%'], ['总容量', '51,840 kg', '第 4 周比第 1 周 +18%'], ['体重', '68.2 → 66.3 kg', '−1.9 kg'], ['腰围', '81 → 78 cm', '−3 cm']], pr: [['平板卧推', '32.5 → 35 kg'], ['深蹲', '40 → 45 kg'], ['硬拉', '45 → 55 kg'], ['杠铃肩推', '20 → 22.5 kg']], ai: '4 个大动作都在涨。前两周蛋白质平均只有 100 g，第 2 周期晚餐固定加一份蛋白质；杠铃肩推加得最慢，可以每次只加 1 kg。' };
const PH_DIFF = [['体重', '68.2 kg', '65.2 kg', '−3.0 kg'], ['腰围', '81 cm', '76 cm', '−5 cm'], ['胸围', '92 cm', '92 cm', '持平'], ['体脂率', '约 19%', '约 16%', '−3%']];
const PH_HIST = [['8/24', 1, 68.2, 81, 92, 19], ['8/31', 8, 67.8, 80, 92, 18.6], ['9/7', 15, 67.3, 79.5, 92, 18.2], ['9/14', 22, 66.9, 79, 92, 17.8], ['9/21', 29, 66.5, 78, 92, 17.4], ['9/28', 36, 66.1, 77.5, 92, 17], ['10/5', 43, 65.6, 77, 92, 16.5], ['10/12', 50, 65.2, 76, 92, 16]];
const PERSIST = ['ck', 'chat', 'chatAgreed', 'privacy', 'user', 'qc', 'prog', 'progAI', 'health', 'hxRg', 'bwRg', 'prRg', 'quota', 'feat', 'rej', 'adv', 'coldN', 'onboarded', 'obStep', 'screen', 'back', 'profile', 'api', 'body', 'supp', 'meals', 'mealId', 'mealSlot', 'wEx', 'wSets', 'wFin', 'wAI', 'hEx', 'report', 'plan', 'sess', 'sessId', 'hxTracked', 'game', 'sched', 'dayIdx', 'recs', 'recBy', 'rRange', 'rFrom', 'rTo'];
const dl = (name, text, type) => Shim.download(name, text, type);
const csvRow = r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',');
const LIB = ['哑铃卧推', '高位下拉', '坐姿划船', '腿举', '罗马尼亚硬拉', '保加利亚分腿蹲', '哑铃飞鸟', '腿弯举', '锤式弯举', '平板支撑'];
const RANGES = [['4–6', 4, 6, true], ['8–12', 8, 12, false], ['10–15', 10, 15, false]];
const FIRE = 'M143.38,17.85a8,8,0,0,0-12.63,3.41l-22,60.41L84.59,58.26a8,8,0,0,0-11.93.89C51,87.53,40,116.08,40,144a88,88,0,0,0,176,0C216,84.55,165.21,36,143.38,17.85Z';
const IC = {
  home: 'M218.83,103.77l-80-75.48a1.14,1.14,0,0,1-.11-.11,16,16,0,0,0-21.53,0l-.11.11L37.17,103.77A16,16,0,0,0,32,115.550V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V160h32v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V115.55A16,16,0,0,0,218.830,103.77ZM208,208H160V160a16,16,0,0,0-16-16H112a16,16,0,0,0-16,16v48H48V115.55l.11-.1L128,40l79.9,75.43.11.1Z',
  history: 'M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V48a8,8,0,0,1,16,0v94.37L90.73,98a8,8,0,0,1,10.07-.38l58.81,44.11L218.73,90a8,8,0,1,1,10.54,12l-64,56a8,8,0,0,1-10.07.38L96.39,114.29,40,163.63V200H224A8,8,0,0,1,232,208Z',
  report: 'M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144Z',
  me: 'M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.560,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z'
};
IC.train = 'M248,120h-8V88a16,16,0,0,0-16-16H208V64a16,16,0,0,0-16-16H168a16,16,0,0,0-16,16v56H104V64A16,16,0,0,0,88,48H64A16,16,0,0,0,48,64v8H32A16,16,0,0,0,16,88v32H8a8,8,0,0,0,0,16h8v32a16,16,0,0,0,16,16H48v8a16,16,0,0,0,16,16H88a16,16,0,0,0,16-16V136h48v56a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16v-8h16a16,16,0,0,0,16-16V136h8a8,8,0,0,0,0-16ZM32,168V88H48v80Zm56,24H64V64H88V192Zm104,0H168V64h24V192Zm32-24H208V88h16Z';
IC.diet = 'M72,88V40a8,8,0,0,1,16,0V88a8,8,0,0,1-16,0ZM216,40V224a8,8,0,0,1-16,0V176H152a8,8,0,0,1-8-8,268.75,268.75,0,0,1,7.22-56.88c9.78-40.49,28.32-67.63,53.63-78.47A8,8,0,0,1,216,40ZM200,53.9c-32.17,24.57-38.47,84.42-39.7,106.1H200ZM119.89,38.69a8,8,0,1,0-15.78,2.63L112,88.63a32,32,0,0,1-64,0l7.88-47.31a8,8,0,1,0-15.78-2.63l-8,48A8.17,8.17,0,0,0,32,88a48.07,48.07,0,0,0,40,47.32V224a8,8,0,0,0,16,0V135.32A48.07,48.07,0,0,0,128,88a8.17,8.17,0,0,0-.11-1.31Z';
const GLOSS = [
  ['组 和 次', '连续做几下算 1 组，做完休息一会儿再做下一组。「4–6 下 × 3 组」就是每组做 4 到 6 下，一共做 3 组。'],
  ['必练 / 选练', '必练是每次都要做完的大动作，排在前面。选练排在后面，时间不够可以跳过。'],
  ['热身组', '正式组之前用轻重量做几下，把关节和肌肉活动开。不计入成绩。'],
  ['一次比一次多一点', '也叫「渐进超负荷」。每次比上次多一点：重量加一点，或者同样重量多做一下。这是变强的关键。'],
  ['容量', '每组的重量 × 次数，全部加起来。用来大概看今天练了多少。'],
  ['余力（RIR）', '做完这一组，你觉得还能再做几下。本计划每组都停在「还剩 1–2 下」：够刺激肌肉，又不容易受伤，第二天恢复得快。'],
  ['力竭', '这一组再也做不了下一下了。不建议做到力竭：受伤风险高、恢复慢。确实要做，必须有保护杠或保护人，并戴好护具。'],
  ['个人纪录 / 1RM', '1RM 是理论上只能做 1 下的最大重量。App 按你做的重量和次数估算，不用真的去试。'],
  ['周期', '每 4 周算一个周期，结束时自动总结这 4 周的变化。'],
  ['减量周', '重量降到平时的 60% 左右练一周，让身体恢复，下周再回到原计划。']
];
const TIPS = {
  '上斜卧推': ['凳子调到 30° 左右，肩胛骨往后往下收紧，贴住凳面。', '杠铃下放到锁骨下方，手肘和身体大约 45°。', '推起时不要耸肩，臀部不离开凳子。'],
  '平板卧推': ['双脚踩实地面，肩胛骨收紧，背部略微拱起。', '杠铃下放到胸口下沿，轻触胸口再推起。', '手腕保持直立，不要往后折。'],
  '杠铃肩推': ['站直，收紧腹部和臀部，杠铃从锁骨处出发。', '向上推时头稍往后让开，杠铃过头后头回到中间。', '不要用腰往后仰来借力。'],
  '侧平举飞鸟': ['身体微微前倾，手肘稍弯曲并保持角度不变。', '用肩膀把手臂抬到与肩同高，不要耸肩。', '下放要慢，比上抬多用 1–2 秒。'],
  '三头下压': ['大臂贴住身体两侧，全程不动。', '只动小臂，往下压到手臂伸直。', '回放时控制速度，不让绳子把手拉上去。'],
  '硬拉': ['杠铃贴近小腿，双脚与髋同宽。', '背挺直，像用腿推地一样把杠铃拉起，杠铃全程贴着腿。', '站直后不要往后仰，下放时先往后推屁股。'],
  '引体向上': ['握距略宽于肩，先把肩胛骨往下沉。', '用背把身体拉上去，下巴过杠。', '下放到手臂接近伸直，不要甩腿借力。'],
  '杠铃划船': ['俯身约 45°，背挺直，膝盖微弯。', '把杠铃拉向肚脐，手肘往后走。', '顶点停半秒，挤一下背部再下放。'],
  '后束飞鸟': ['俯身或用器械，手肘微弯。', '把手臂往两侧打开，感觉肩膀后侧发力。', '重量要轻，不要用背部和甩动借力。'],
  '面拉': ['绳索调到脸的高度，双手反握绳子两端。', '把绳子拉向额头，同时双手往两边分开。', '顶点时大臂与地面平行，停一下再还原。'],
  '二头弯举': ['大臂贴住身体，不要往前晃。', '只动小臂把重量举起，顶点捏紧。', '下放到手臂伸直，全程不甩身体。'],
  '深蹲': ['双脚略宽于肩，脚尖稍微朝外。', '屁股往后往下坐，膝盖和脚尖同方向。', '蹲到大腿至少与地面平行，脚跟不离地。'],
  '卷腹': ['仰卧屈膝，双手放在胸前或耳侧。', '用腹部把肩膀卷离地面，下背部贴地。', '不要用手拉脖子。'],
  '臀桥': ['上背靠凳子，双脚踩实，杠铃放在髋部。', '用臀部把髋往上顶，直到身体成一条直线。', '顶点夹紧臀部停 1 秒，不要用腰往上拱。']
};
const TIPS_DEF = ['先用轻重量把动作做标准，再慢慢加重。', '全程控制速度，下放比上推慢一点。', '哪里感到疼痛就停下，换一个动作。'];
const RING_COL = { mono: ['var(--color-accent-300)', 'var(--color-accent)', 'var(--color-accent-600)'], tri: ['oklch(0.74 0.14 289)', 'oklch(0.82 0.15 135)', 'oklch(0.78 0.11 215)'] };
const navyBF = (sex, h, neck, waist, hip) => {
  if (!h || !neck || !waist) return null;
  if (sex === '男') return waist > neck ? 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450 : null;
  return hip && waist + hip > neck ? 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(h)) - 450 : null;
};
const bmiBF = (sex, h, w, age) => (!h || !w || !age) ? null : 1.2 * (w / (h / 100) ** 2) + 0.23 * age - 10.8 * (sex === '男' ? 1 : 0) - 5.4;
const PLAN = [
  { day: '推', sub: '胸 / 肩 / 三头', ex: [
    { name: '上斜卧推', lo: 4, hi: 6, n: 3, big: true, last: [30, [6, 6, 6]] },
    { name: '平板卧推', lo: 4, hi: 6, n: 3, big: true, last: [40, [6, 5, 5]] },
    { name: '杠铃肩推', lo: 4, hi: 6, n: 3, big: true, last: [25, [5, 5, 4]] },
    { name: '侧平举飞鸟', lo: 8, hi: 12, n: 3, step: 1, last: [6, [12, 12, 11]] },
    { name: '三头下压', lo: 8, hi: 12, n: 3, last: [20, [12, 12, 12]] }] },
  { day: '拉', sub: '背 / 二头', ex: [
    { name: '硬拉', lo: 4, hi: 6, n: 3, big: true, last: [60, [6, 6, 6]] },
    { name: '引体向上', lo: 4, hi: 6, n: 3, big: true, last: [0, [6, 5, 5]] },
    { name: '杠铃划船', lo: 4, hi: 6, n: 3, big: true, last: [40, [6, 6, 5]] },
    { name: '后束飞鸟', lo: 8, hi: 12, n: 3, step: 1, last: [5, [12, 12, 10]] },
    { name: '面拉', lo: 8, hi: 12, n: 3, last: [15, [12, 12, 12]] },
    { name: '二头弯举', lo: 8, hi: 12, n: 3, step: 1, last: [10, [10, 10, 9]] }] },
  { day: '腿', sub: '腿 / 肩 / 外形补强', ex: [
    { name: '深蹲', lo: 4, hi: 6, n: 3, big: true, last: [50, [6, 6, 5]] },
    { name: '杠铃肩推', lo: 4, hi: 6, n: 3, big: true, last: [25, [5, 5, 5]] },
    { name: '面拉', lo: 8, hi: 12, n: 3, last: [15, [12, 12, 11]] },
    { name: '侧平举飞鸟', lo: 8, hi: 12, n: 3, step: 1, last: [6, [12, 11, 11]] },
    { name: '卷腹', lo: 8, hi: 12, n: 3, last: [0, [12, 12, 10]] },
    { name: '臀桥', lo: 8, hi: 12, n: 3, last: [40, [12, 12, 12]] }] }
];
const WD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'], TODAY_WD = 0;
const dayCalc = (days, len) => { const d = [...days].sort((a, b) => a - b), pos = d.indexOf(TODAY_WD); if (pos >= 0) return { rest: false, idx: pos % len, d }; const nx = d.find(x => x > TODAY_WD) ?? d[0]; return { rest: true, idx: d.indexOf(nx) % len, next: nx, d }; };
const RANGES_R = [['d1', '今天', 1], ['d3', '近 3 天', 3], ['w', '近 7 天', 7], ['m', '近 30 天', 30], ['q', '近 90 天', 90], ['all', '全部', 0]];
const R_START = '2026-08-24', R_END = '2026-10-12';
const pd = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const md = d => `${d.getMonth() + 1}月${d.getDate()}日`;
const R_SAMPLE = {
  d1: [['0 次', '62 g', '65.2 kg'], [['训练', '今天推日还没开始。上次推日平板卧推 40 kg 做到 6/5/5，今天目标每组 6 下。'], ['饮食', '早餐和午餐共 62 g 蛋白质、820 kcal，离目标还差 68 g，晚餐需要一份主要蛋白质。'], ['身体', '体重 65.2 kg，比昨天轻 0.2 kg。昨晚睡了 7.5 小时，适合练大重量。'], ['今天建议', '1. 晚餐鸡胸 200 g 或牛肉 200 g，把蛋白质补到 130 g。\n2. 训练前 1 小时吃根香蕉。\n3. 平板卧推 40 kg 每组冲 6 下。']]],
  d2: [['0 次', '96 g', '−0.2 kg'], [['训练', '昨天休息，今天推日。前天硬拉 60 kg 三组做满，下次加到 62.5 kg。'], ['饮食', '两天平均蛋白质 96 g，昨天晚餐只有一份青菜和面，蛋白质偏少。'], ['身体', '体重 65.4 → 65.2 kg。步数平均 7,100，略低于 8,000。'], ['建议', '1. 今天晚餐补足蛋白质。\n2. 晚饭后走 15 分钟，把步数补到 8,000。']]],
  d3: [['1 次', '104 g', '−0.3 kg'], [['训练', '3 天里练了 1 次拉日，硬拉、划船都完成目标，引体向上停在 5 下。'], ['饮食', '蛋白质平均 104 g，3 天都没到 130 g。热量平均 1,980 kcal。'], ['身体', '体重 65.5 → 65.2 kg，睡眠平均 7.1 小时。'], ['建议', '1. 引体向上下次每组冲 6 下，做不到就用弹力带辅助最后一组。\n2. 每天加一勺蛋白粉，能补约 24 g。']]],
  w: [['3 次', '118 g', '−1.0 kg'], null],
  m: [['12 次', '121 g', '−2.1 kg'], [['训练', '一个月练了 12 次，出勤率 100%。平板卧推 35 → 40 kg，深蹲 45 → 50 kg，硬拉 50 → 60 kg。杠铃肩推 22.5 → 25 kg 后停了两周。'], ['饮食', '蛋白质平均 121 g，达标 18 天。热量平均 2,060 kcal，周末偏高约 300 kcal。'], ['身体', '体重 67.3 → 65.2 kg，腰围 79 → 76 cm，胸围持平。减的主要是脂肪。'], ['下月建议', '1. 杠铃肩推退到 22.5 kg 重新爬。\n2. 周末外食优先选蛋白质多的菜。\n3. 继续每周三练，深蹲目标 55 kg。']]],
  y: [['21 次', '119 g', '−3.0 kg'], [['训练', '目前只有 7 周记录，共 21 次训练。所有大动作都在涨，平均每周加 1.2 kg。'], ['饮食', '蛋白质平均 119 g，前三周偏低（约 100 g），之后稳定在 125 g 以上。'], ['身体', '体重 68.2 → 65.2 kg，腰围 81 → 76 cm。'], ['长期建议', '1. 记录满 3 个月后再判断平台期。\n2. 体重降到 63 kg 左右时，改成「边增肌边减脂」小幅调整热量。']]]
};
R_SAMPLE.all = R_SAMPLE.y; R_SAMPLE.q = R_SAMPLE.y;
const REC_LOCAL = [['鸡胸肉200克 米饭一碗 西兰花', 49, 700, '蛋白质最多、做法简单'], ['清蒸鱼200克 豆腐 米饭半碗', 46, 450, '热量低，适合减脂期晚餐'], ['牛肉150克 面一碗 青菜', 42, 630, '想吃面的时候选这个'], ['虾仁炒蛋 鸡蛋两个 虾150克 米饭一碗', 42, 525, '外卖也好点'], ['酸奶 蛋白粉一勺 香蕉', 35, 320, '练后加餐，不想做饭时']];
const FOOD = [['鸡蛋', 6, 70, 1], ['鸡胸', 23, 120, 100], ['牛肉', 20, 150, 100], ['鱼', 18, 110, 100], ['虾', 20, 90, 100], ['米饭', 4, 230, 1], ['牛奶', 8, 85, 250], ['酸奶', 10, 100, 1], ['蛋白粉', 24, 120, 1], ['面包', 4, 80, 1], ['面', 10, 380, 1], ['豆腐', 8, 80, 100], ['西兰花', 3, 35, 1], ['青菜', 2, 30, 1], ['燕麦', 5, 150, 1], ['香蕉', 1, 100, 1], ['奶茶', 2, 350, 1]];
const DG = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const cn = s => s.replace(/[零一二两三四五六七八九十百]+/g, m => { let n = 0, c = 0; for (const ch of m) { if (ch === '百') { n += (c || 1) * 100; c = 0; } else if (ch === '十') { n += (c || 1) * 10; c = 0; } else c = DG[ch]; } return String(n + c); });
const localEst = text => {
  let w = text, p = 0, k = 0, hit = 0;
  for (const [key, fp, fk, base] of FOOD) {
    const i = w.indexOf(key); if (i < 0) continue; hit++;
    const aft = cn(w.slice(i + key.length, i + key.length + 8)), bef = cn(w.slice(Math.max(0, i - 4), i));
    let q = 1, u = '';
    const ma = aft.match(/^[^\d，,]{0,2}?(\d+(?:\.\d+)?)\s*(g|克|ml|毫升|个|碗|杯|勺|份|片)?/), mb = bef.match(/(\d+(?:\.\d+)?)\s*(个|碗|杯|勺|份|片)?$/);
    if (ma) { q = +ma[1]; u = ma[2] || ''; } else if (mb) { q = +mb[1]; u = mb[2] || ''; }
    const f = /g|克|ml|毫升/.test(u) ? q / base : (base > 1 && q > 20 ? q / base : q);
    p += fp * f; k += fk * f; w = w.slice(0, i) + ' '.repeat(key.length) + w.slice(i + key.length);
  }
  return hit ? { p: Math.round(p), kcal: Math.round(k / 10) * 10 } : { p: 15, kcal: 400 };
};
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
const f1 = v => String(Math.round(v * 10) / 10);
const BODY_F = { weight: ['体重', 'kg', 1], bf: ['体脂率', '%', 1], steps: ['步数', '步', 0], sleep: ['睡眠', '小时', 1], cardio: ['有氧', '分钟', 0], waist: ['腰围', 'cm', 1], chest: ['胸围', 'cm', 1], arm: ['臂围', 'cm', 1] };
const PROF_F = { height: ['身高', 'cm', 0], weight: ['体重', 'kg', 1], age: ['年龄', '岁', 0] };
const GOALS = [['bulk', '先增肌', '偏瘦、肌肉量不足', 250], ['cut', '先减脂', '有肚子、体脂偏高', -400], ['recomp', '边增肌边减脂', '新手，增肌减脂同时进行', 0]];
const HIST = {
  '平板卧推': [['8/31', 32.5, 6], ['9/7', 32.5, 6], ['9/14', 35, 5], ['9/21', 35, 6], ['9/28', 37.5, 5], ['10/5', 40, 6]],
  '深蹲': [['9/4', 40, 6], ['9/11', 42.5, 6], ['9/18', 45, 5], ['9/25', 45, 6], ['10/2', 47.5, 6], ['10/9', 50, 6]],
  '硬拉': [['9/2', 45, 6], ['9/9', 50, 5], ['9/16', 50, 6], ['9/23', 55, 6], ['9/30', 57.5, 6], ['10/10', 60, 6]],
  '杠铃肩推': [['8/31', 20, 6], ['9/7', 20, 6], ['9/14', 22.5, 5], ['9/21', 22.5, 6], ['9/28', 25, 4], ['10/5', 25, 5]]
};
const BW = [66.4, 66.3, 66.5, 66.1, 66.0, 66.2, 65.9, 65.8, 65.9, 65.6, 65.7, 65.5, 65.4, 65.2];
const SESS0 = [['10/10 周六', 1, 4820], ['10/9 周五', 2, 5210], ['10/5 周一', 0, 3960], ['10/2 周五', 2, 4980], ['9/30 周三', 1, 4610], ['9/28 周一', 0, 3720], ['9/25 周五', 2, 4750]];
const mkSess = () => SESS0.map(([d, di, vol], i) => ({ id: i + 1, d, t: PLAN[di].day, vol, ex: PLAN[di].ex.map(e => [e.name, `${e.last[0] ? String(Math.max(0, e.last[0] - (i >= 3 && e.big ? 2.5 : 0))) : '自重'} × ${e.last[1].join('·')}`]) }));
const SAMPLE_REPORT = [
  ['训练', '本周练了 3 次（推 / 拉 / 腿），全部按计划完成。硬拉 60 kg 三组都做满 6 下，平板卧推 40 kg 做到 6/5/5，杠铃肩推连续两周停在 25 kg。'],
  ['饮食', '蛋白质 7 天里有 4 天达到 130 g，周三和周六只有 90 g 左右，都是晚餐蛋白质偏少。热量平均每天 2,050 kcal，比目标少约 100 kcal，在减脂范围内。'],
  ['身体', '体重从 66.2 kg 降到 65.2 kg，每周约 0.5 kg，速度合适。睡眠平均 6.8 小时，周四只睡了 5.5 小时，那周五的深蹲次数下降。'],
  ['下周建议', '1. 平板卧推保持 40 kg，目标每组 6 下，做满再加 2.5 kg。\n2. 杠铃肩推卡住两周，可以先降到 22.5 kg 做 3 组 6 下，再往上加。\n3. 晚餐固定加一份蛋白质（鸡胸 150 g 或鸡蛋 3 个），把低于 130 g 的天数补上。\n4. 尽量睡够 7 小时，步数保持每天 8,000 以上。']
];
const SYS = '你是用户的私人健身助手。原则：薄肌=有一定肌肉量+较低体脂；坚持渐进式超负荷（下次加重量，加不上就同重量多做次数）；大动作4–6次×3组，小动作8–12次×3–4组；蛋白质每天约等于体重斤数的克数；偏瘦小幅热量盈余，偏胖适度缺口；少加工糖。回答用中文，简洁、具体到数字，不说空话。';

const PROG_SYS = `你是力量训练教练，负责决定用户今天这个动作怎么进步。硬性规则：
1. 大动作始终保持每组 4–6 下、3 组；小动作 8–12 下。不要为了加重让次数掉到下限以下。
2. 不要求每次都加重。可选方式：加 1 kg、加 3 磅(1.36 kg)、加 5 磅(2.27 kg)、加 2.5 kg、重量不变加次数、重量不变加 1 组。加组在一个 4 周周期内最多 1–2 次。
3. 上肢推类（卧推、肩推）优先小幅加重（1 kg 或 3 磅）；下肢（深蹲、硬拉）可以 2.5 kg。
4. 上次没做满上限次数就不加重，先加次数。同一重量连续两次卡住，考虑减 5–10% 重新爬。
5. 睡眠少于 6 小时、自述很累、标记了不适、体检指标异常时，倾向保持或减量。
6. 目标是每组结束时还剩 1–2 下余力（RIR 1–2），不要建议做到力竭。
只能从给定选项中选一个。只输出 JSON：{"rec":"选项key","why":"一到两句理由，提到具体数字"}`;
const PV_ITEMS = [
  ['账号信息', '微信身份标识（OpenID），以及你自己设置的头像和昵称。用于登录和多设备同步。'],
  ['健身数据', '训练、饮食、体重、睡眠、步数等记录。加密传输，保存在我们的云端服务器，用于生成计划和分析。'],
  ['AI 处理', '生成建议时，相关记录会去掉身份信息后发给 AI 服务商。不发送头像、昵称和身体照片。'],
  ['可选信息', '体检报告、饮食照片只在你主动上传时收集，体检报告会再单独征得同意；身体照片只存在手机里。'],
  ['你的权利', '随时在「我的 → 数据与账号」导出、删除数据，撤回授权或注销账号。']
];
const HL_ITEMS = [['血压', '132 / 86 mmHg', '偏高'], ['尿酸', '468 μmol/L', '偏高'], ['低密度脂蛋白', '3.6 mmol/L', '偏高'], ['空腹血糖', '5.1 mmol/L', '正常'], ['谷丙转氨酶', '28 U/L', '正常'], ['肌酐', '82 μmol/L', '正常']];
const HL_ADJ = [
  ['大重量组不憋气，用力时呼气', '依据：血压偏高。长时间憋气会让血压骤升。硬拉、深蹲每组不超过 6 下，组间休息不少于 3 分钟。'],
  ['休息日加 2 次 30 分钟快走或骑车', '依据：血压和低密度脂蛋白偏高，有氧对两者都有帮助。强度保持在能边走边说话。'],
  ['少喝含糖饮料和啤酒，每天喝水 2 L 以上', '依据：尿酸偏高。蛋白质优先鸡蛋、牛奶、鸡胸，少喝浓肉汤和海鲜汤。'],
  ['复查前不做力竭组和 1RM 测试', '依据：和每组留 1–2 下余力的原则一致。力竭和极限重量时血压升得最高。']
];
const BW_ALL = Array.from({ length: 50 }, (_, i) => { const d = new Date(2026, 7, 24 + i); return { d, lbl: `${d.getMonth() + 1}/${d.getDate()}`, v: i === 49 ? 65.2 : Math.round((68.2 - 3 * i / 49 + 0.22 * Math.sin(i * 1.7) + 0.12 * Math.cos(i * 0.9)) * 10) / 10 }; });
const cheer = () => Shim.cheer();
const seed = () => ({
  privacy: false, onboarded: false, obStep: 0, screen: 'privacy', back: null, user: { logged: false, nick: '', avatar: null }, qc: {}, prog: {}, progAI: {}, health: null, hxRg: 'm3', bwRg: 'm1', prRg: 'all',
  profile: { sex: '男', height: 175, weight: 65.2, age: 26, goal: 'cut' },
  api: { mode: 'builtin', url: 'https://api.deepseek.com', key: '', model: 'deepseek-flash' }, quota: { day: '', used: 0 },
  body: { water: 1250, weight: 65.2, bf: null, steps: 6420, sleep: 7.5, cardio: null, waist: 76, chest: 92, arm: null },
  supp: { whey: false, creatine: true },
  meals: [{ id: 1, slot: '早餐', text: '鸡蛋两个 牛奶一杯 燕麦', p: 20, kcal: 380, by: '本地估算' }, { id: 2, slot: '午餐', text: '鸡胸肉150克 米饭一碗 西兰花', p: 42, kcal: 440, by: '本地估算' }],
  mealId: 3, mealSlot: '晚餐', mealText: '', mealBusy: false,
  dayIdx: 0, wEx: 0, wSets: Array.from({ length: 12 }, () => []), sched: { mode: 'rec', days: [0, 2, 4] }, recs: null, recBusy: false, recBy: '', rRange: 'w', rFrom: '2026-09-01', rTo: '2026-09-30', wW: null, wR: null, wRest: null, wFin: false, wAI: '', wAIBusy: false,
  hEx: '平板卧推', report: null, repBusy: false, repErr: '', apiMsg: '', apiBusy: false, showKey: false,
  plan: JSON.parse(JSON.stringify(PLAN)), sess: mkSess(), sessId: 20, hxTracked: Object.keys(HIST),
  game: { xp: 1840, weeks: 7, best: 9, sim: 0, adj: 1, adjWhy: '', paused: false, remind: true, tRem: true, tTime: '19:00', pain: [], painLvl: 0, prot: false, rules: false },
  feat: { ...DEF_FEAT }, rej: {}, adv: {}, coldN: null, chat: [], chatAgreed: false, chatIn: '', chatBusy: false, ck: { done: false, streak: 12 }, ckLater: false
});
const FEATS = [['diet', '饮食记录', '蛋白质和热量。关掉后隐藏「饮食」标签和首页饮食卡片'], ['quick', '快速记录', '首页的体重、睡眠、步数、补剂小格子'], ['photo', '身体变化', '围度对比，照片对比可选'], ['pr', '个人纪录', '每个动作的最好成绩和里程碑'], ['game', '积分与连续打卡', '火焰、等级和积分规则'], ['cycle', '周期总结', '每 4 周一次的阶段回顾'], ['report', 'AI 分析报告', '进步页里的「AI 分析」'], ['chat', 'AI 对话', '首页的「问 AI 教练」入口']];
const CHAT_SYS = '你在和用户对话。用中文，简短具体，先给结论再给理由，不超过 200 字，不用 Markdown。你不是医生：涉及疼痛、受伤、疾病、用药、孕期、心脏不适时不做诊断，明确建议就医。不推荐任何药物、激素或违禁补剂。与健身、饮食、作息无关的问题，礼貌地说明只回答这些。';
const MED_RE = /疼|痛|伤|肿|麻|药|病|心脏|胸闷|头晕|晕|血压|血糖|孕|哮喘|骨折|扭|发烧/;
const CHAT_TERMS = ['回答由 AI 自动生成，可能出错，仅供参考。', '不是医疗建议，不能代替医生、营养师或持证教练。', '有伤病、慢性病、在孕期或正在服药，开始或调整训练前请先咨询医生。', '训练中出现胸痛、呼吸困难、头晕或剧痛，请立即停止并就医；紧急情况拨打 120。', '对话内容会发送到 AI 服务生成回答。请不要输入身份证号、病历等敏感信息。'];
const CHAT_SUGS = ['今天练完腿很酸，明天还能练吗？', '卧推总卡在 40 kg 怎么办？', '晚上 9 点练完吃什么好？', '减脂期可以喝酒吗？'];
const AI_FREE = Shim.aiFree();
const mdStrip = t => String(t).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/`+/g, '').replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '· ').replace(/\n{3,}/g, '\n\n').trim();
const DEF_FEAT = Object.fromEntries(FEATS.map(([k]) => [k, true]));
const ADV = [
  ['平板卧推保持 40 kg，每组做满 6 下再加 2.5 kg', '依据：最近 3 次卧推都是 40 kg，最后一组分别只做了 5、5、6 下，还没稳定做满。'],
  ['杠铃肩推先降到 22.5 kg，做 3 组 6 下', '依据：25 kg 已经连续 2 周停在每组 4 下。先降重量把次数做满，更容易突破。'],
  ['晚餐固定加一份 150 g 鸡胸肉或鱼', '依据：7 天里有 3 天蛋白质不到 100 g，缺口都在晚餐。'],
  ['训练前一晚保证睡够 7 小时', '依据：上周四只睡了 5.5 小时，周五深蹲每组少做 1–2 下。']
];
const PAIN = [['肩', ['杠铃肩推', '上斜卧推', '平板卧推', '侧平举飞鸟', '哑铃卧推']], ['肘', ['三头下压', '二头弯举', '锤式弯举']], ['腰', ['硬拉', '深蹲', '杠铃划船', '罗马尼亚硬拉']], ['膝', ['深蹲', '腿举', '保加利亚分腿蹲', '腿弯举']], ['手腕', ['平板卧推', '杠铃肩推', '杠铃划船']]];
const RULES = [['完成一组', '+10'], ['打破个人纪录', '+30'], ['完成一次训练', '+50'], ['记录饮食 / 身体数据', '+5'], ['蛋白质当天达标', '+20'], ['休息日记录睡眠', '+10'], ['完成 4 周周期', '+200']];
const e1rm = (w, r) => w * (1 + r / 30);
const reqOf = e => e.req ?? !!e.big;
const localAlts = n => {
  const K = [[/卧推|推胸|飞鸟|夹胸/, [['哑铃卧推', .4, '每只手'], ['器械推胸', 1], ['俯卧撑', 0]]], [/肩推|推举/, [['哑铃肩推', .4, '每只手'], ['器械肩推', 1]]], [/侧平举/, [['哑铃侧平举', 1, '每只手'], ['绳索侧平举', .8]]],
    [/蹲|腿举|弓步/, [['腿举', 2], ['高脚杯深蹲', .4], ['保加利亚分腿蹲', .3, '每只手']]], [/拉|划船|下拉|引体/, [['坐姿划船', 1], ['高位下拉', 0], ['单臂哑铃划船', .4, '每只手']]],
    [/弯举|二头/, [['锤式弯举', 1], ['绳索弯举', 1.5]]], [/三头|臂屈伸|下压/, [['绳索下压', 1], ['窄距俯卧撑', 0]]], [/臀|髋/, [['杠铃臀推', 1.2], ['器械臀推', 1]]], [/腹|核心/, [['悬垂举腿', 0], ['平板支撑', 0, '每组 40 秒']]]];
  const hit = K.find(([re]) => re.test(n)); return hit ? hit[1] : [['同部位器械版本', 1], ['同部位哑铃版本', .4, '每只手']];
};
const r25 = w => Math.round(w / 2.5) * 2.5;
const TRANSIENT = { ckLater: false, undo: null, hExOpen: false, goalSheet: false, mealSheet: false, wkSheet: false, painSheet: false, swSheet: null, cySheet: false, wu: {}, wFeel: 1, photoBusy: false, cam: null, voice: null, vcNow: 0, dataMsg: '', rSheet: null, mOpen: {}, now: 0, pad: null, celebrate: null, toast: null, exSheet: null, bfSheet: null, sessSheet: null, rIn: false, hxEdit: false, hxAll: false, hxOpen: {}, hxSel: null, bwSel: null, tbDrag: null, hlBusy: false, voiceBusy: false, pvRefused: false, progBusy: false, loginBusy: false, wuSkip: {}, phOn: false, phSplit: 50 };

const PHOTO_R = [[['宫保鸡丁', '约 200 g', 28, 420], ['米饭', '一碗', 5, 230], ['炒青菜', '一份', 3, 90]], [['番茄炒蛋', '一份', 14, 260], ['米饭', '一碗', 5, 230], ['紫菜蛋花汤', '一碗', 3, 40]], [['牛肉面', '一碗', 24, 520], ['卤蛋', '1 个', 7, 80]]];
const VOICE_SAMPLE = '牛肉面一碗，加了个卤蛋';
const VOICE_R = [['牛肉面', '一碗', 24, 520], ['卤蛋', '1 个', 7, 80]];
const CamView = Shim.CamView;
const Wave = Shim.Wave;

class Component extends DCLogic {
  state = (() => { const s = seed(); try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { const d = seed(); Object.assign(s, j, { wRest: null, mealBusy: false, repBusy: false, wAIBusy: false, apiBusy: false, recBusy: false }); ['game', 'sched', 'profile', 'api', 'body', 'supp'].forEach(k => { s[k] = { ...d[k], ...(j[k] || {}) }; }); if (!Array.isArray(s.game.pain)) s.game.pain = []; if (typeof s.game.sim !== 'number') s.game.sim = 0; } } catch (e) {} return { ...s, ...TRANSIENT, now: Date.now() }; })();

  componentDidMount() { this.state.plan.forEach((_, i) => this.reorderReq(i)); this.tick = setInterval(() => { const r = this.state.wRest; if (!r) return; const now = Date.now(); if (now >= r.end && !r.buzz) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} this.note('休息结束', '开始下一组'); this.setState({ now, wRest: { ...r, buzz: true } }); } else this.setState({ now }); }, 500); this.rt = setTimeout(() => this.setState({ rIn: true }), 120); }
  componentWillUnmount() { this.capKill(); clearInterval(this.tick); clearTimeout(this.rt); clearTimeout(this.tt); }
  setGame = patch => this.setState(s => ({ game: { ...s.game, ...patch } }));
  note = (t, l) => { this.setState({ toast: { id: Date.now(), t, l } }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toast: null }), 2200); };
  addWater = (d, goal) => { const v = this.state.body.water || 0, n = Math.max(0, v + d); this.setState({ body: { ...this.state.body, water: n } }); if (v < goal && n >= goal) this.award(5, '喝水达标'); };
  addMeal = (text, p, kcal, by) => {
    const id = this.state.mealId, slot = this.state.mealSlot, pS = this.state.meals.reduce((a, m) => a + (m.p || 0), 0) + p;
    this.setState(s => ({ meals: [...s.meals, { id, slot, text, p, kcal, by }], mealId: id + 1, mealSheet: false }));
    this.mealCheer(slot, p, pS);
  };
  mealCheer = (slot, p, pS) => {
    const T = this.targets(), hit = pS >= T.p && !this.state.game.prot;
    if (hit) this.setState(st => ({ game: { ...st.game, prot: true } }));
    cheer();
    setTimeout(() => this.award(hit ? 20 : 5, '', { rocket: true, title: hit ? '蛋白质达标！' : `${slot}记好了`, meal: { a: pS - p, b: pS, t: T.p }, num: `+${p}`, unit: 'g 蛋白质', sub: hit ? `今天 ${pS} g，目标 ${T.p} g 完成` : `今天 ${pS} / ${T.p} g · 还差 ${T.p - pS} g` }), 0);
  };
  dOnPhoto = ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return; const rd = new FileReader(); rd.onload = () => this.photoMeal(rd.result); rd.readAsDataURL(f); };
  photoMeal = async url => {
    this.setState({ photoBusy: true });
    try {
      const t = await this.ai([{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜，按中国常见份量估算。只输出JSON：{"name":"菜名和份量","protein":克,"kcal":千卡}' }, { type: 'image_url', image_url: { url } }] }]);
      const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); this.addMeal(j.name, Math.round(j.protein), Math.round(j.kcal), '拍照识别 · AI');
    } catch (e) {
      await new Promise(r => setTimeout(r, 900)); const k = PHOTO_S[this.state.mealId % PHOTO_S.length];
      this.addMeal(k[0], k[1], k[2], this.aiOk() ? '识图失败 · 示例结果（模型需支持识图）' : '拍照识别 · 示例结果');
    }
    this.setState({ photoBusy: false });
  };
  camRef = React.createRef();
  cap = (k, patch) => this.setState(s => ({ [k]: s[k] ? { ...s[k], ...patch } : null }));
  capKill = () => { clearInterval(this.upT); clearInterval(this.stT); clearInterval(this.vcT); clearTimeout(this.vcFb); try { this.sr && this.sr.abort(); } catch (e) {} this.sr = null; };
  camOpen = nx => { this.capKill(); this.setState({ cam: { stage: 'shoot' }, mealSlot: nx }); };
  camClose = () => { this.capKill(); this.setState({ cam: null }); };
  camShot = () => { const img = this.camRef.current ? this.camRef.current.grab() : null; this.cap('cam', { flash: Date.now() }); setTimeout(() => this.camUpload(img), 260); };
  camAlbum = ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return; const rd = new FileReader(); rd.onload = () => this.camUpload(rd.result); rd.readAsDataURL(f); };
  camUpload = img => {
    this.cap('cam', { stage: 'upload', img, up: 0, kb: 380 + Math.round(Math.random() * 110) }); clearInterval(this.upT);
    this.upT = setInterval(() => { const c = this.state.cam; if (!c) return clearInterval(this.upT); const up = Math.min(100, c.up + 8 + Math.random() * 14); this.cap('cam', { up }); if (up >= 100) { clearInterval(this.upT); setTimeout(() => this.capThink('cam', img), 250); } }, 110);
  };
  capThink = async (k, payload) => {
    this.cap(k, { stage: 'think', step: 0 }); clearInterval(this.stT);
    this.stT = setInterval(() => { const c = this.state[k]; if (!c || c.stage !== 'think') return clearInterval(this.stT); if (c.step < 2) this.cap(k, { step: c.step + 1 }); }, 850);
    const wait = new Promise(r => setTimeout(r, 2700)); let res;
    try { res = await this.aiItems(k, payload); } catch (e) { res = this.capFallback(k, payload); }
    await wait; clearInterval(this.stT);
    if (this.state[k] && this.state[k].stage === 'think') this.cap(k, { stage: 'result', step: 3, items: res.items, by: res.by });
  };
  aiItems = async (k, payload) => {
    if (!this.aiOk() || !payload) throw new Error('no ai');
    const ask = '按中国常见份量估算每样食物。只输出JSON：{"items":[{"name":"食物","portion":"份量","protein":克,"kcal":千卡}]}';
    const msg = k === 'cam' ? [{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜。' + ask }, { type: 'image_url', image_url: { url: payload } }] }] : [{ role: 'user', content: '用户说他吃了：「' + payload + '」。拆出每样食物，' + ask }];
    const t = await this.ai(msg), j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    const items = (j.items || []).map(x => [String(x.name), String(x.portion || ''), Math.round(+x.protein || 0), Math.round(+x.kcal || 0)]); if (!items.length) throw new Error('empty');
    return { items, by: (k === 'cam' ? '拍照识别' : '语音识别') + ' · ' + this.aiName() };
  };
  capFallback = (k, payload) => {
    if (k === 'cam') return { items: PHOTO_R[this.state.mealId % PHOTO_R.length], by: payload && this.aiOk() ? '识图失败 · 示例结果（模型需支持识图）' : '示例结果 · 配置 AI 后识别真实照片' };
    if (!payload || payload === VOICE_SAMPLE) return { items: VOICE_R, by: '本地估算' };
    const r = localEst(payload); return { items: [[payload, '', r.p, r.kcal]], by: '本地估算' };
  };
  capSave = k => { const c = this.state[k]; if (!c || !c.items || !c.items.length) return; const P = c.items.reduce((a, x) => a + x[2], 0), K = c.items.reduce((a, x) => a + x[3], 0); this.capKill(); this.setState({ [k]: null }); this.addMeal(c.items.map(x => x[0] + x[1]).join(' '), P, K, c.by); };
  capDel = (k, i) => { const c = this.state[k]; if (c) this.cap(k, { items: c.items.filter((_, j) => j !== i) }); };
  vcOpen = nx => { this.capKill(); const t0 = Date.now(); this.setState({ voice: { stage: 'rec', text: '', t0, talk: false }, vcNow: t0, mealSlot: nx }); this.vcT = setInterval(() => this.setState({ vcNow: Date.now() }), 250); this.vcListen(); };
  vcListen = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let got = false, simOn = false;
    const sim = () => {
      if (got || simOn || !this.state.voice) return; simOn = true; try { this.sr && this.sr.abort(); } catch (e) {} this.sr = null; let i = 0; this.cap('voice', { sim: true });
      const step = () => { const v = this.state.voice; if (!v || v.stage !== 'rec') return; i++; this.cap('voice', { text: VOICE_SAMPLE.slice(0, i), talk: i < VOICE_SAMPLE.length }); if (i < VOICE_SAMPLE.length) this.vcFb = setTimeout(step, VOICE_SAMPLE[i - 1] === '，' ? 420 : 140 + Math.random() * 90); };
      this.cap('voice', { talk: true }); this.vcFb = setTimeout(step, 350);
    };
    if (SR) { try { const r = new SR(); r.lang = 'zh-CN'; r.interimResults = true; r.continuous = true; r.onresult = e => { got = true; let t = ''; for (const x of e.results) t += x[0].transcript; this.cap('voice', { text: t, talk: true }); }; r.onerror = () => { if (!got) sim(); }; r.start(); this.sr = r; this.vcFb = setTimeout(sim, 2600); return; } catch (e) {} }
    this.vcFb = setTimeout(sim, 700);
  };
  vcDone = () => { const v = this.state.voice; if (!v || v.stage !== 'rec') return; this.capKill(); const text = (v.text || '').trim() || VOICE_SAMPLE; this.cap('voice', { text, talk: false }); this.capThink('voice', text); };
  vcCancel = () => { this.capKill(); this.setState({ voice: null }); };
  vcType = () => { const t = (this.state.voice && this.state.voice.text) || ''; this.capKill(); this.setState({ voice: null, mealSheet: true, mealText: t, recs: null }); };
  vCapture(nx) {
    const s = this.state, c = s.cam, v = s.voice, h = React.createElement, k = c ? 'cam' : 'voice', A = c || v;
    const spin = h('span', { style: { display: 'block', width: 16, height: 16, boxSizing: 'border-box', borderRadius: '50%', border: '2px solid var(--color-neutral-700)', borderTopColor: 'var(--color-accent)', animation: 'dcSpin .8s linear infinite' } });
    const STEPS = k === 'cam' ? ['认出每道菜', '按碗盘估算份量', '算蛋白质和热量'] : ['听写成文字', '拆出每样食物', '算蛋白质和热量'];
    const st = A ? (A.stage === 'upload' ? -1 : A.step) : -1;
    const items = (A && A.items) || [], P = items.reduce((a, x) => a + x[2], 0), K = items.reduce((a, x) => a + x[3], 0), sec = v ? Math.max(0, Math.floor((s.vcNow - v.t0) / 1000)) : 0;
    return {
      dqCam: () => this.camOpen(nx), dqVoice: () => this.vcOpen(nx), dqVoiceSub: '如：牛肉面加个蛋', dqVoiceBd: 'var(--color-divider)',
      camOn: !!c, camTitle: '拍' + s.mealSlot, camShoot: !!c && c.stage === 'shoot', camBusy: !!c && (c.stage === 'upload' || c.stage === 'think'), camRes: !!c && c.stage === 'result',
      camLive: !!c && c.stage === 'shoot', camView: c && c.stage === 'shoot' ? h(CamView, { ref: this.camRef }) : null, camFrame: !!c && c.stage === 'shoot',
      camImgEl: c && c.img ? h('img', { src: c.img, alt: '刚拍的照片', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' } }) : null, camNoImg: !!c && c.stage !== 'shoot' && !c.img,
      camFlash: c && c.flash ? h('div', { key: c.flash, style: { position: 'absolute', inset: 0, background: 'var(--color-neutral-100)', animation: 'dcFlash .35s ease-out both', pointerEvents: 'none' } }) : null,
      camScan: c && c.stage === 'think' ? h('div', { style: { position: 'absolute', left: 0, right: 0, top: 0, height: '40%', background: 'linear-gradient(to bottom, transparent, color-mix(in srgb, var(--color-accent) 30%, transparent) 92%, var(--color-accent-300))', animation: 'dcScan 1.5s ease-in-out infinite', pointerEvents: 'none' } }) : null,
      camUp: !!c && c.stage === 'upload', camUpPct: c ? Math.round(c.up || 0) : 0, camUpTxt: c ? `已压缩到 ${c.kb || 0} KB · 长边 1080 px` : '',
      camShot: this.camShot, camAlbum: this.camAlbum, camClose: this.camClose, camType: () => { this.camClose(); this.setState({ mealSheet: true, recs: null }); },
      busyTitle: !A ? '' : A.stage === 'upload' ? '正在上传照片' : k === 'cam' ? 'AI 正在看你的' + s.mealSlot : 'AI 正在理解你说的',
      busySteps: STEPS.map((l, i) => ({ l, spin, done: i < st, cur: i === st, wait: i > st || st < 0, fg: i < st ? 'var(--color-neutral-300)' : i === st ? 'var(--color-text)' : 'var(--color-neutral-500)' })),
      resItems: items.map((x, i) => ({ n: x[0], q: x[1], p: x[2] + ' g', kc: x[3] + ' kcal', del: () => this.capDel(k, i) })), resEmpty: !items.length,
      resN: items.length ? `AI 识别到 ${items.length} 样 · 不对的可以删掉` : '都删掉了，重新来一次', resTotal: `${P} g 蛋白质 · ${K} kcal`, resSaveT: `记入${s.mealSlot} · +${P} g`, resSave: () => this.capSave(k),
      resRetryT: k === 'cam' ? '重拍' : '重说', resRetry: k === 'cam' ? () => this.setState({ cam: { stage: 'shoot' } }) : () => this.vcOpen(s.mealSlot), resBy: (A && A.by) || '',
      vcOn: !!v, vcRec: !!v && v.stage === 'rec', vcBusy: !!v && v.stage === 'think', vcRes: !!v && v.stage === 'result',
      vcTitle: `说说${s.mealSlot}吃了什么`, vcText: (v && v.text) || '', vcPh: !!v && !v.text, vcHasText: !!(v && v.text), vcTime: v && v.stage === 'rec' ? `0:${String(Math.min(59, sec)).padStart(2, '0')}` : '',
      vcWave: v && v.stage === 'rec' ? h(Wave, { talk: !!v.talk }) : null,
      vcRings: v && v.stage === 'rec' ? h(React.Fragment, null, [0, 1, 2].map(i => h('span', { key: i, style: { position: 'absolute', inset: 0, borderRadius: '50%', border: '1.5px solid var(--color-accent)', animation: `dcRing 2.1s ${i * .7}s ease-out infinite`, pointerEvents: 'none' } }))) : null,
      vcCaret: v && v.stage === 'rec' ? h('span', { style: { display: 'inline-block', width: 2, height: '1.1em', marginLeft: 2, verticalAlign: '-0.15em', background: 'var(--color-accent)', animation: 'dcBlink 1s steps(1) infinite' } }) : null,
      vcHint: v && v.sim ? '演示模式：预览拿不到麦克风，自动填入示例' : '说完点一下',
      vcDone: this.vcDone, vcCancel: this.vcCancel, vcType: this.vcType
    };
  }
  swOpen = () => { this.setState({ swSheet: true, wMenu: false }); const e = this.wCur().e, A = this.state.swAI; if (!(A && A.for === e.name && A.list)) this.swAsk(); };
  swAsk = async () => {
    const s = this.state, e = this.wCur().e, [w, r] = e.last, bw = s.body.weight || s.profile.weight || 65;
    if (!this.aiOk() || s.offline) { this.setState({ swAI: { for: e.name, err: s.offline ? '网络断开' : 'AI 未配置' } }); return; }
    this.setState({ swAI: { for: e.name, busy: true } });
    try {
      const others = this.plan().ex.map(x => x.name).filter(n => n !== e.name).join('、');
      const t = await this.ai([{ role: 'system', content: '你是健身教练。用户在健身房，当前动作的器械被占了。给 3 个替代动作：练同一部位、同样的动作模式，健身房常见，且不和今天计划里的其他动作重复。按用户上次的重量和次数换算起始重量（哑铃写每只手的重量，自重动作重量写 0），宁可偏轻，取 2.5 kg 的整数倍（哑铃 1 kg 或 2 kg 的整数倍）。只输出 JSON 数组：[{"name":"动作名","kg":数字,"reps":次数,"note":"每只手 / 自重 / 空","why":"一句话：为什么能替代、重量怎么算的，30 字内"}]' }, { role: 'user', content: `当前动作：${e.name}（${e.big ? '大动作' : '小动作'}，计划 ${e.lo}–${e.hi} 下 × ${e.n} 组）\n上次：${w ? w + ' kg' : '自重'} × ${r.length ? r.join('、') : '没有记录'}\n体重：${bw} kg\n今天计划里的其他动作：${others}` }]);
      const j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1));
      const list = j.filter(x => x && x.name).slice(0, 4).map(x => ({ n: String(x.name), w: Math.max(0, Number(x.kg) || 0), r: Math.max(1, Math.round(Number(x.reps) || e.lo)), nt: x.note && x.note !== '空' ? String(x.note) : '', why: String(x.why || '') }));
      if (!list.length) throw new Error('没有结果');
      this.setState({ swAI: { for: e.name, list } });
    } catch (err) {
      await new Promise(z => setTimeout(z, 700));
      this.setState({ swAI: { for: e.name, err: '请求失败' } });
    }
  };
  swapTo = (n, w) => { const i = this.state.wEx; this.setPlanEx(l => l.map((x, k) => k === i ? { ...x, name: n, last: [w, []] } : x)); this.setState({ swSheet: null, wW: null, wR: null }); this.note('已换成', n); };
  exportCsv = () => {
    const s = this.state, L = [csvRow(['训练记录']), csvRow(['日期', '类型', '动作', '重量 × 次数', '容量 kg'])];
    s.sess.forEach(x => x.ex.forEach(([n, v], i) => L.push(csvRow([x.d, x.t + '日', n, v, i ? '' : x.vol]))));
    L.push('', csvRow(['饮食 · 今天']), csvRow(['餐次', '内容', '蛋白质 g', '热量 kcal', '来源'])); s.meals.forEach(m => L.push(csvRow([m.slot, m.text, m.p, m.kcal, m.by])));
    L.push('', csvRow(['身体数据 · 今天']), csvRow(['项目', '数值', '单位'])); Object.entries(BODY_F).forEach(([k, [l, u]]) => L.push(csvRow([l, s.body[k], u]))); L.push(csvRow(['喝水', s.body.water, 'ml']));
    dl('健身记录-2026-10-12.csv', '\ufeff' + L.join('\r\n'), 'text/csv;charset=utf-8');
    this.setState({ dataMsg: `已导出 ${s.sess.length} 次训练、${s.meals.length} 条饮食。用 Excel 或 WPS 打开。` });
  };
  exportJson = () => { const s = this.state, o = { v: 1, at: '2026-10-12' }; PERSIST.forEach(k => o[k] = s[k]); o.api = { ...s.api, key: '' }; dl('健身助手备份-2026-10-12.json', JSON.stringify(o), 'application/json'); this.setState({ dataMsg: '备份已下载。备份里不含 API Key，恢复后需要重新填。' }); };
  importJson = ev => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return;
    f.text().then(t => { const j = JSON.parse(t); if (!j || !j.plan) throw 0; const d = seed(), patch = {}; PERSIST.forEach(k => { if (k in j) patch[k] = j[k]; }); ['game', 'sched', 'profile', 'api', 'body', 'supp'].forEach(k => { if (patch[k]) patch[k] = { ...d[k], ...patch[k] }; }); if (patch.api) patch.api.key = patch.api.key || this.state.api.key; this.setState({ ...patch, dataMsg: `已从备份恢复 · ${(j.sess || []).length} 次训练、${(j.meals || []).length} 条饮食` }); })
      .catch(() => this.setState({ dataMsg: '这个文件不是有效的备份' }));
  };
  waterGoal = () => {
    const s = this.state, p = s.profile, w = p.weight || 65, ht = p.height || 170, P = this.plan(), train = !dayCalc(s.sched.days, s.plan.length).rest, st = s.body.steps || 0;
    const parts = [[`体重 ${f1(w)} kg × 30 ml`, Math.round(w * 30)], [`身高 ${ht} cm`, Math.round((ht - 170) * 10)]];
    if (train) parts.push([`今天${P.day}日训练（约 1 小时）`, 600]);
    if (s.wFin) parts.push(['已练完 · 补回出汗', 250]);
    if (st > 8000) parts.push([`步数 ${st.toLocaleString()}`, Math.floor((st - 8000) / 1000) * 50]);
    return { g: Math.round(parts.reduce((a, x) => a + x[1], 0) / 50) * 50, parts: parts.filter(x => x[1]) };
  };
  award = (xp, label, big) => {
    const g = this.state.game, out = { game: { ...g, xp: g.xp + xp } };
    if (big) out.celebrate = { ...big, gain: 0, id: Date.now() };
    else if (/^纪录/.test(label)) { out.toast = { id: Date.now(), t: '新纪录', l: label.replace(/^纪录 · /, '') }; clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toast: null }), 2200); }
    this.setState(out);
  };
  cycleMiss = () => this.setGame({ sim: (this.state.game.sim + 1) % 5 });
  cycleCold = () => { const c = this.state.coldN; this.setState({ coldN: c == null ? 0 : c === 0 ? 2 : null }); };
  applyAdj = (adj, why) => this.setGame({ adj, adjWhy: why, sim: 0 });
  togglePain = k => { const p = this.state.game.pain, np = p.includes(k) ? p.filter(x => x !== k) : [...p, k]; this.setGame({ pain: np, ...(np.length ? {} : { painLvl: 0 }) }); };
  painOf(name) { const p = this.state.game.pain; if (p.length && this.state.game.painLvl === 2) return p[0]; const hit = PAIN.find(([k, l]) => p.includes(k) && l.includes(name)); return hit ? hit[0] : null; }
  chatRef = el => { this._chatEl = el; if (el) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; }); };
  chatSend = async q => {
    const s = this.state, text = (q ?? s.chatIn ?? '').trim(); if (!text || s.chatBusy) return;
    const id = Date.now(), warn = MED_RE.test(text), p = s.profile, P = this.plan(), T = this.targets();
    const hist = (s.chat || []).filter(m => !m.err).slice(-6).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.t }));
    const ctx = `用户资料：${p.sex}，${p.age}岁，${p.height}cm，${p.weight}kg，目标${(GOALS.find(g => g[0] === p.goal) || [])[1] || ''}。每日目标蛋白质${T.p}g、热量${T.kcal}kcal。今天计划：${P.day}日，${P.ex.map(e => e.name + (e.last[1].length ? ` 上次${e.last[0]}kg×${e.last[1].join('/')}` : '')).join('；')}。`;
    this.setState(st => ({ chat: [...(st.chat || []), { id, role: 'user', t: text }], chatIn: '', chatBusy: true }));
    let t, err = false;
    try { t = await this.ai([{ role: 'system', content: SYS + ' ' + CHAT_SYS + ' ' + ctx }, ...hist, { role: 'user', content: text }]); }
    catch (e) { t = e.message + '。可以到「我的 → AI 服务」检查设置。'; err = true; }
    this.setState(st => ({ chat: [...(st.chat || []), { id: id + 1, role: 'ai', t, warn: warn && !err, err }], chatBusy: false }));
  };
  componentDidUpdate() {
    const s = this.state, keep = {}, el = this._chatEl, cl = (s.chat || []).length + (s.chatBusy ? 1 : 0);
    if (el && this._cl !== cl) { this._cl = cl; requestAnimationFrame(() => { if (this._chatEl) this._chatEl.scrollTop = this._chatEl.scrollHeight; }); }
    PERSIST.forEach(k => keep[k] = s[k]);
    try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {}
  }
  resetAll = () => this.setState({ ...seed(), ...TRANSIENT, now: Date.now() });

  go = (screen, back) => { this.setState({ screen, back: back || null, pad: null, rIn: false }); clearTimeout(this.rt); this.rt = setTimeout(() => this.setState({ rIn: true }), 80); };
  goBack = () => this.go(this.state.back || 'home');

  aiBuiltin() { return (this.state.api.mode || 'builtin') === 'builtin'; }
  quotaUsed() { const q = this.state.quota || {}; return q.day === new Date().toDateString() ? q.used : 0; }
  aiOk() { return this.aiBuiltin() ? this.quotaUsed() < AI_FREE : !!this.state.api.key; }
  aiName() { return this.aiBuiltin() ? '内置 AI' : this.state.api.model; }
  aiLabel() { return this.aiBuiltin() ? `内置 · 今天剩 ${Math.max(0, AI_FREE - this.quotaUsed())} 次` : this.state.api.key ? this.state.api.model + ' · 已配置' : '自带 Key · 未配置'; }
  async ai(messages) { return mdStrip(await this.aiRaw(messages)); }
  async aiRaw(messages) {
    if (this.state.offline) throw new Error('网络断开');
    if (this.aiBuiltin()) {
      const used = this.quotaUsed();
      if (used >= AI_FREE) throw new Error(`今天的 ${AI_FREE} 次免费额度用完了，明天 0 点恢复`);
      if (messages.some(m => Array.isArray(m.content) && m.content.some(c => c.type === 'image_url'))) throw new Error('内置服务暂不支持识图');
      if (!window.claude || !window.claude.complete) throw new Error('内置服务暂时连不上');
      const prompt = messages.map(m => (m.role === 'system' ? '【设定】' : '') + (typeof m.content === 'string' ? m.content : m.content.map(c => c.text || '').join('\n'))).join('\n\n');
      const t = await window.claude.complete(prompt);
      this.setState({ quota: { day: new Date().toDateString(), used: used + 1 } });
      return String(t).trim();
    }
    const { url, key, model } = this.state.api;
    if (!key) throw new Error('还没配置 API Key');
    const r = await fetch(url.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages, temperature: 0.3 }) });
    if (!r.ok) throw new Error('请求失败 HTTP ' + r.status);
    const j = await r.json();
    return j.choices[0].message.content.trim();
  }

  plan() { return this.state.plan[this.state.dayIdx] || this.state.plan[0]; }
  setSched = sched => {
    const info = dayCalc(sched.days, this.state.plan.length), patch = { sched };
    if (info.idx !== this.state.dayIdx) Object.assign(patch, { dayIdx: info.idx, wSets: Array.from({ length: 12 }, () => []), wEx: 0, wFin: false, wW: null, wR: null });
    this.setState(patch);
  };
  toggleDay = k => { const d = this.state.sched.days, on = d.includes(k); if (on && d.length <= 1) return; this.setSched({ mode: 'custom', days: on ? d.filter(x => x !== k) : [...d, k].sort((a, b) => a - b) }); };
  useRec = () => this.setSched({ mode: 'rec', days: [0, 2, 4] });
  schedRows() { const s = this.state, info = dayCalc(s.sched.days, s.plan.length); return info.d.map((wd, i) => { const p = s.plan[i % s.plan.length]; return { day: `${WD[wd]} · ${p.day}`, sub: p.sub, ex: p.ex.map(e => `${e.name} ${e.lo}–${e.hi}×${e.n}`).join('　'), exShort: p.ex.map(e => e.name).join('、') }; }); }
  dayChips() { const d = this.state.sched.days; return WD.map((l, k) => ({ l: l.slice(1), on: d.includes(k), bd: d.includes(k) ? 'var(--color-accent)' : 'var(--color-divider)', fg: d.includes(k) ? 'var(--color-accent-200)' : 'var(--color-neutral-500)', bg: d.includes(k) ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent', pick: () => this.toggleDay(k) })); }
  recGo = async () => {
    const s = this.state, T = this.targets(), pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), kS = s.meals.reduce((a, m) => a + (m.kcal || 0), 0), rp = Math.max(0, T.p - pS), rk = Math.max(0, T.kcal - kS);
    this.setState({ recBusy: true });
    let list, by = 'AI 推荐';
    try {
      const t = await this.ai([{ role: 'system', content: SYS + ' 只输出JSON数组，3项：[{"name":"具体吃什么含克数","p":蛋白质克,"kcal":千卡,"why":"一句理由"}]。用中国家常或外卖能买到的。' }, { role: 'user', content: `今天${this.plan().day}日，目标「${T.g[1]}」。已吃：${s.meals.map(m => m.slot + ' ' + m.text).join('；') || '无'}。还差蛋白质 ${rp} g、热量 ${rk} kcal。下一餐是${s.mealSlot}，推荐 3 个选择。` }]);
      list = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)).slice(0, 3).map(x => [x.name, Math.round(x.p), Math.round(x.kcal), x.why]);
    } catch (e) {
      by = this.aiOk() ? 'AI 失败 · 本地推荐' : '本地推荐 · 配置 AI 后按你的口味推荐';
      list = [...REC_LOCAL].sort((a, b) => (Math.abs(a[1] - rp) + Math.max(0, a[2] - rk) / 20) - (Math.abs(b[1] - rp) + Math.max(0, b[2] - rk) / 20)).slice(0, 3);
    }
    this.setState({ recs: list, recBy: by, recBusy: false });
  };
  recAdd = r => {
    this.setState(s => ({ recs: s.recs.filter(x => x !== r) }));
    this.addMeal(r[0], r[1], r[2], '按推荐');
  };
  reorderReq = di => this.setState(s => {
    const D = di ?? s.dayIdx, ex = s.plan[D].ex, idx = ex.map((_, k) => k).sort((a, b) => (reqOf(ex[b]) - reqOf(ex[a])) || a - b);
    if (idx.every((k, i) => k === i)) return null;
    const plan = s.plan.map((d, i) => i === D ? { ...d, ex: idx.map(k => ex[k]) } : d);
    return D !== s.dayIdx ? { plan } : { plan, wSets: [...idx.map(k => s.wSets[k] || []), ...s.wSets.slice(ex.length)], wEx: Math.max(0, idx.indexOf(s.wEx)) };
  });
  setPlanEx(fn) { const pl = this.state.plan.map((d, i) => i === this.state.dayIdx ? { ...d, ex: fn(d.ex) } : d); this.setState({ plan: pl }); }
  exOpen = mode => { const e = this.plan().ex[this.state.wEx]; this.setState({ exSheet: mode === 'add' ? { mode, name: '', rg: 1, n: 3 } : { mode, name: e.name, rg: Math.max(0, RANGES.findIndex(r => r[1] === e.lo)), n: e.n } }); };
  pSave = () => {
    const x = this.state.exSheet, name = x.name.trim(); if (!name) return; const [, lo, hi, big] = RANGES[x.rg];
    this.setState(s => ({ plan: s.plan.map((d, i) => i !== x.di ? d : { ...d, ex: x.mode === 'add' ? [...d.ex, { name, lo, hi, n: x.n, big, req: x.req ?? big, last: [big ? 20 : 10, []] }] : d.ex.map((e, k) => k === x.ei ? { ...e, name, lo, hi, big, n: x.n, req: x.req ?? reqOf(e) } : e) }), wSets: x.mode === 'add' && x.di === s.dayIdx ? [...s.wSets, []] : s.wSets, exSheet: null }));
    this.reorderReq(x.di);
    this.note('✓', x.mode === 'add' ? `已加到${this.state.plan[x.di].day}日` : '已保存');
  };
  pDel = () => { const x = this.state.exSheet; if (this.state.plan[x.di].ex.length <= 1) return; this.setState(s => ({ plan: s.plan.map((d, i) => i !== x.di ? d : { ...d, ex: d.ex.filter((_, k) => k !== x.ei) }), wSets: x.di === s.dayIdx ? s.wSets.filter((_, k) => k !== x.ei) : s.wSets, wEx: x.di === s.dayIdx ? Math.max(0, Math.min(s.wEx, s.plan[x.di].ex.length - 2)) : s.wEx, exSheet: null })); };
  pMove = dd => { const x = this.state.exSheet, j = x.ei + dd, n = this.state.plan[x.di].ex.length; if (j < 0 || j >= n) return; const sw = a => { const b = [...a]; [b[x.ei], b[j]] = [b[j], b[x.ei]]; return b; }; this.setState(s => ({ plan: s.plan.map((d, i) => i !== x.di ? d : { ...d, ex: sw(d.ex) }), wSets: x.di === s.dayIdx ? sw(s.wSets) : s.wSets, exSheet: { ...x, ei: j } })); };
  exSave = () => {
    const x = this.state.exSheet, name = x.name.trim(); if (!name) return; if (x.di != null) return this.pSave();
    const [, lo, hi, big] = RANGES[x.rg];
    if (x.mode === 'add') {
      const ex = this.plan().ex.length;
      this.setPlanEx(l => [...l, { name, lo, hi, n: x.n, big, req: x.req ?? big, last: [big ? 20 : 10, []] }]);
      this.setState(s => { const w = [...s.wSets]; w.splice(ex, 0, []); return { wSets: w, wEx: ex, wW: null, wR: null, exSheet: null, wFin: false }; });
    } else { const i = this.state.wEx; this.setPlanEx(l => l.map((e, k) => k === i ? { ...e, name, lo, hi, big, n: x.n, req: x.req ?? reqOf(e) } : e)); this.setState({ exSheet: null }); }
    this.reorderReq();
  };
  exDel = () => {
    if (this.state.exSheet && this.state.exSheet.di != null) return this.pDel();
    const i = this.state.wEx; if (this.plan().ex.length <= 1) return;
    this.setPlanEx(l => l.filter((_, k) => k !== i));
    this.setState(s => ({ wSets: s.wSets.filter((_, k) => k !== i), wEx: Math.max(0, i - 1), wW: null, wR: null, exSheet: null }));
  };
  exMove = d => {
    if (this.state.exSheet && this.state.exSheet.di != null) return this.pMove(d);
    const i = this.state.wEx, j = i + d, n = this.plan().ex.length; if (j < 0 || j >= n) return;
    if (reqOf(this.plan().ex[i]) !== reqOf(this.plan().ex[j])) return this.note('顺序', '必练固定在前，选练在后');
    const sw = a => { const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b; };
    this.setPlanEx(sw); this.setState(s => ({ wSets: sw(s.wSets), wEx: j }));
  };
  stepOf(e) { return e.step || parseFloat(this.props.weightStep ?? '2.5') || 2.5; }
  tgt(e) {
    const [w, r] = e.last, st = this.stepOf(e);
    const adj = this.state.game.adj;
    if (this.state.coldN === 0) return { w: Math.max(0, r25((w || 0) * 0.6)), r: e.hi, why: `第一次练，还没有你的记录。先用能标准做 ${e.hi} 下的轻重量试，做完自动记为起点，下次再按你的表现调整。`, first: true };
    if ((this.state.rej || {})[e.name] && r.length) return { w, r: Math.min(...r), why: `按上次的 ${w ? f1(w) + ' kg' : '自重'} × ${Math.min(...r)} 练，不自动加重。想加时点「恢复建议」` };
    if (adj < 1 && w) return { w: r25(w * adj), r: e.lo, why: `${this.state.game.adjWhy}：上次 ${f1(w)} kg，这次用 ${Math.round(adj * 100)}%，动作做标准就好` };
    if (!r.length) return { w, r: e.lo, why: '新加的动作，先用这个重量试，做完自动记为基准' };
    const P = this.progOpts(e), k = (this.state.prog || {})[e.name] ?? P.rec, o = P.opts.find(x => x.k === k) || P.opts[0];
    return { w: o.w, r: o.r, n: o.n, why: P.why, P, k: o.k };
  }
  next(e, sets) {
    if (!sets.length) return '今天没做，下次照旧';
    const w = Math.max(...sets.map(x => x.w)), top = sets.filter(x => x.w === w), st = this.stepOf(e), fs = top.map(x => x.f);
    if (top.length >= e.n && top.every(x => x.r >= e.hi)) {
      if (fs.includes('力竭')) return `下次 ${w ? f1(w) + ' kg' : '自重'} 不加，有组做到力竭，先把 ${e.hi} 下做稳`;
      if (fs.length && fs.every(f => f === '轻松')) return `下次 ${f1(w + st * 2)} kg × ${e.lo}（每组都轻松，多加一档）`;
      return `下次 ${f1(w + st)} kg × ${e.lo}`;
    }
    if (fs.filter(f => f === '力竭').length >= 2) return `下次 ${w ? f1(w) + ' kg' : '自重'}，多组力竭，下次还做不到就降 ${f1(st)} kg`;
    return `下次 ${w ? f1(w) + ' kg' : '自重'}，每组争取 ${Math.min(e.hi, Math.min(...top.map(x => x.r)) + 1)} 下`;
  }
  wCur() {
    const s = this.state, e = this.plan().ex[s.wEx], sets = s.wSets[s.wEx], l = sets[sets.length - 1], t = this.tgt(e);
    return { e, t, sets, w: s.wW ?? (l ? l.w : t.w), r: s.wR ?? (l ? l.r : t.r) };
  }
  restSec(e) { const p = this.props.restPreset ?? '大动作 3 分 / 小动作 90 秒'; if (p === '不计时') return 0; const sh = p.indexOf('2 分') >= 0; return e.big ? (sh ? 120 : 180) : (sh ? 60 : 90); }
  wAdj = (f, d) => { const c = this.wCur(); if (f === 'w') this.setState({ wW: Math.max(0, Math.round((c.w + d * this.stepOf(c.e)) * 10) / 10) }); else this.setState({ wR: Math.max(1, c.r + d) }); };
  armUndo = (l, rest) => { const s = this.state; this.setState({ undo: { id: Date.now(), l, rest, wSets: s.wSets, xp: s.game.xp } }); clearTimeout(this.ut); this.ut = setTimeout(() => this.setState({ undo: null }), 6000); };
  doUndo = () => { const u = this.state.undo; if (!u) return; clearTimeout(this.ut); this.setState(s => ({ wSets: u.wSets, game: { ...s.game, xp: u.xp }, wRest: u.rest ? null : s.wRest, undo: null, toast: null, wW: null, wR: null })); };
  wDone = () => {
    const c = this.wCur(), sec = this.restSec(c.e), i = c.sets.length, [lw, lr] = c.e.last;
    this.armUndo(`已记录第 ${i + 1} 组 · ${c.w ? f1(c.w) + ' kg' : '自重'} × ${c.r}`, true);
    const pr = lr.length && (c.w > lw || (c.w === lw && lr[i] != null && c.r > lr[i]));
    this.setState(s => ({ wSets: s.wSets.map((x, k) => k === s.wEx ? [...x, { w: c.w, r: c.r, f: FEELS[s.wFeel] }] : x), wW: null, wR: null, wFeel: 1, wRest: sec ? { end: Date.now() + sec * 1000, total: sec } : null, now: Date.now() }));
    if (pr) { const prev = e1rm(lw, Math.max(...lr)), now = e1rm(c.w, c.r); this.award(30, `纪录 · ${c.e.name} ${f1(c.w)}×${c.r} · 估算1RM ${f1(now)} kg${now > prev ? ` ↑${f1(now - prev)}` : ''}`); }
    else this.award(10, `第 ${i + 1} 组 ✓`);
  };
  missReq() {
    const s = this.state, ex = this.plan().ex, i = ex.findIndex((e, k) => reqOf(e) && !this.painOf(e.name) && s.wSets[k].length < this.nOf(e));
    if (i < 0) return false;
    this.setState({ wEx: i, wW: null, wR: null }); this.note('还有必练', `${ex[i].name} 还差 ${this.nOf(ex[i]) - s.wSets[i].length} 组`); return true;
  }
  wFinish = () => {
    if (this.missReq()) return;
    const s = this.state, ex = this.plan().ex, cnt = s.wSets.reduce((t, r) => t + r.length, 0), vol = Math.round(s.wSets.reduce((t, r) => t + r.reduce((u, x) => u + x.w * x.r, 0), 0));
    const item = { id: s.sessId, d: '10/12 周一', t: this.plan().day, vol, ex: ex.map((e, i) => [e.name, s.wSets[i].length ? `${s.wSets[i][0].w || '自重'} × ${s.wSets[i].map(x => x.r).join('·')}` : '未做']).filter(x => x[1] !== '未做') };
    this.setState({ wFin: true, wRest: null, wAI: '', sess: [item, ...s.sess.filter(x => x.d !== item.d)], sessId: s.sessId + 1 });
    const K = this.kcalOf(); cheer();
    this.award(50, '', { title: '训练完成！', num: `${K.kcal}`, unit: 'kcal 已燃烧', sub: `${cnt} 组 · 容量 ${vol.toLocaleString()} kg · 本周第 1 / ${s.sched.days.length} 练` });
  };
  wAsk = async () => {
    const ex = this.plan().ex, s = this.state;
    const sum = ex.map((e, i) => `${e.name}：${s.wSets[i].map(x => `${x.w || '自重'}kg×${x.r}`).join('，') || '未做'}（上次 ${e.last[0]}kg×${e.last[1].join('/')}，目标 ${e.lo}–${e.hi} 下）`).join('\n');
    this.setState({ wAIBusy: true, wAI: '' });
    try { const t = await this.ai([{ role: 'system', content: SYS }, { role: 'user', content: `今天${this.plan().day}日训练：\n${sum}\n估算消耗约 ${this.kcalOf().kcal} kcal。请逐个动作告诉我下次怎么进步（每组留 1–2 下余力、不做到力竭；加重优先 1 kg 或 3 磅，也可以加次数或偶尔加一组），最后一句说明练后该补多少蛋白质和碳水。不超过 150 字。` }]); this.setState({ wAI: t, wAIBusy: false }); }
    catch (e) { this.setState({ wAI: e.message + '。上面的「下次目标」是本地按渐进超负荷规则算的，不依赖 AI。', wAIBusy: false }); }
  };

  openPad = (key, label, unit, val, dec) => this.setState({ pad: { key, label, unit, dec, buf: val == null ? '' : f1(val), fresh: true } });
  padKey = k => this.setState(s => {
    const p = s.pad; if (!p) return null;
    if (k === '.' && (!p.dec || (!p.fresh && p.buf.includes('.')))) return null;
    let b = p.fresh ? '' : p.buf;
    if (k === '⌫') b = b.slice(0, -1); else if (k === '.') b = (b || '0') + '.'; else if (b.length < 6) b = b === '0' ? k : b + k;
    return { pad: { ...p, buf: b, fresh: false } };
  });
  padOk = () => {
    const p = this.state.pad, v = p.buf === '' ? null : parseFloat(p.buf), [g, f] = p.key.split('.'), patch = { pad: null };
    if (g === 'w') { if (v != null) patch[f === 'w' ? 'wW' : 'wR'] = f === 'w' ? v : Math.max(1, Math.round(v)); }
    else { patch[g] = { ...this.state[g], [f]: v }; if (g === 'profile' && f === 'weight' && v) patch.body = { ...this.state.body, weight: v }; if (g === 'body' && f === 'weight' && v) patch.profile = { ...this.state.profile, weight: v }; }
    this.setState(patch);
    if (g === 'body' && v != null && !this.state.bfSheet) { const rest = dayCalc(this.state.sched.days, this.state.plan.length).rest; if (f === 'sleep' && rest) this.award(10, '休息日恢复 · 睡眠已记录'); else this.award(5, `${p.label}已记录`); }
  };
  bfUse = v => { this.setState({ body: { ...this.state.body, bf: Math.round(v * 10) / 10 }, bfSheet: null }); this.award(5, '体脂率已记录'); };
  sessToggle = id => this.setState(s => ({ hxOpen: { ...s.hxOpen, [id]: !s.hxOpen[id] } }));
  sessDel = id => this.setState(s => ({ sess: s.sess.filter(x => x.id !== id) }));
  sessExDel = (id, k) => this.setState(s => ({ sess: s.sess.map(x => x.id === id ? { ...x, ex: x.ex.filter((_, j) => j !== k) } : x) }));
  sessAdd = () => {
    const x = this.state.sessSheet, d = this.state.plan[x.t];
    const item = { id: this.state.sessId, d: x.d, t: d.day, vol: 0, ex: d.ex.map(e => [e.name, `${e.last[0] || '自重'} × ${e.last[1].join('·') || e.lo}`]) };
    this.setState(s => ({ sess: [item, ...s.sess], sessId: s.sessId + 1, sessSheet: null, hxOpen: { ...s.hxOpen, [item.id]: true } }));
  };
  trackDel = k => this.setState(s => { const t = s.hxTracked.filter(x => x !== k); return { hxTracked: t, hEx: s.hEx === k ? (t[0] || '') : s.hEx }; });
  trackAdd = k => this.setState(s => ({ hxTracked: [...s.hxTracked, k], hEx: k }));
  padClose = () => this.setState({ pad: null });

  mealAdd = async () => {
    const text = this.state.mealText.trim(); if (!text) return;
    const id = this.state.mealId, slot = this.state.mealSlot;
    this.setState(s => ({ meals: [...s.meals, { id, slot, text, p: null, kcal: null, by: '估算中…' }], mealId: id + 1, mealText: '', mealBusy: true, mealSheet: false }));
    let r, by = 'AI 估算';
    try {
      const t = await this.ai([{ role: 'system', content: '你是营养估算助手。只输出JSON：{"protein":克数,"kcal":千卡}，按中国常见份量估算。' }, { role: 'user', content: text }]);
      const j = JSON.parse(t.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); r = { p: Math.round(j.protein), kcal: Math.round(j.kcal) };
    } catch (e) { r = localEst(text); by = this.aiOk() ? 'AI 失败 · 本地估算' : '本地估算'; }
    this.setState(s => ({ meals: s.meals.map(m => m.id === id ? { ...m, ...r, by } : m), mealBusy: false }));
    this.mealCheer(slot, r.p, this.state.meals.reduce((a, m) => a + (m.id === id ? r.p : (m.p || 0)), 0));
  };
  analyze = async () => {
    const s = this.state, pt = this.targets();
    const data = `目标：${GOALS.find(g => g[0] === s.profile.goal)[1]}；${s.profile.sex} ${s.profile.height}cm ${s.profile.weight}kg；蛋白质目标 ${pt.p}g，热量目标 ${pt.kcal}kcal。\n近14天体重：${BW.join(',')}\n主要动作记录：${Object.entries(HIST).map(([k, v]) => k + ' ' + v.map(x => `${x[0]} ${x[1]}kg×${x[2]}`).join('；')).join('\n')}\n今天饮食：${s.meals.map(m => m.slot + ' ' + m.text).join('；')}\n睡眠 ${s.body.sleep ?? '-'}h，步数 ${s.body.steps ?? '-'}，今天精神${['很累', '一般', '好'][(s.qc || {}).energy] || '未记录'}，喝水 ${s.body.water || 0} ml${s.health ? '；体检：血压、尿酸、低密度脂蛋白偏高' : ''}`;
    this.setState({ repBusy: true, repErr: '' });
    try {
      const t = await this.ai([{ role: 'system', content: SYS }, { role: 'user', content: data + '\n\n分析范围：' + this.rangeInfo().date + '（只看这个时间段的数据）。写一份报告，严格分四段，每段以【训练】【饮食】【身体】【下周建议】开头。下周建议用 1. 2. 3. 编号，每条具体到重量/克数。' }]);
      const parts = []; t.replace(/【([^】]+)】([\s\S]*?)(?=【|$)/g, (m, h, b) => { parts.push([h, b.trim()]); return m; });
      this.setState({ report: parts.length ? parts : [['分析', t]], repBusy: false });
    } catch (e) { this.setState({ repBusy: false, repErr: e.message }); }
  };
  testApi = async () => {
    this.setState({ apiBusy: true, apiMsg: '' });
    try { await this.ai([{ role: 'user', content: '回复：连接成功' }]); this.setState({ apiBusy: false, apiMsg: 'ok' }); }
    catch (e) { this.setState({ apiBusy: false, apiMsg: e.message }); }
  };
  setApi = k => ev => this.setState({ api: { ...this.state.api, [k]: ev.target.value }, apiMsg: '' });
  targets() {
    const p = this.state.profile, g = GOALS.find(x => x[0] === p.goal) || GOALS[2];
    const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === '男' ? 5 : -161);
    return { p: Math.round(p.weight * 2), kcal: Math.round((bmr * 1.45 + g[3]) / 50) * 50, g };
  }

  nOf(e) { return this.tgt(e).n || e.n; }
  progOpts(e) {
    const s = this.state, [w, r] = e.last, st = this.stepOf(e), B = s.body, q = s.qc || {}, minR = Math.min(...r), full = r.every(x => x >= e.hi);
    const lower = /深蹲|硬拉|腿|臀/.test(e.name), tired = q.energy === 0 || (B.sleep != null && B.sleep < 6) || s.game.pain.length > 0;
    const wt = x => x ? `${f1(x)} kg` : '自重', O = [], add = (k, l, sub, w2, r2, n2) => O.push({ k, l, sub, w: Math.max(0, Math.round(w2 * 10) / 10), r: r2, n: n2 });
    let rec, why;
    if (full && w) {
      let inc = lower && e.big ? [['kg25', 2.5, '+2.5 kg', '下肢大动作的常用幅度'], ['lb5', 2.27, '+5 磅（≈2.3 kg）', '比 2.5 kg 稍轻'], ['kg1', 1, '+1 kg', '最稳，状态一般时选']] : [['kg1', 1, '+1 kg', '小片，上肢最容易守住次数'], ['lb3', 1.36, '+3 磅（≈1.4 kg）', '有磅片的健身房可选'], ['kg25', 2.5, '+2.5 kg', '跳得大，次数可能掉到 4 下']];
      if (!e.big) inc = [['kg1', st, `+${f1(st)} kg`, '小动作每次加一档'], ['lb3', 1.36, '+3 磅（≈1.4 kg）', '']];
      if (tired) add('hold', `保持 ${wt(w)} × ${e.hi}`, '今天状态一般，先巩固', w, e.hi);
      inc.forEach(([k, d, l, sub]) => add(k, `${l} → ${wt(w + d)} × ${e.lo}`, sub, w + d, e.lo));
      add('set', `重量不变，加 1 组 → ${e.n + 1} 组`, '一个周期内最多用 1–2 次', w, e.hi, e.n + 1);
      rec = tired ? 'hold' : O[0].k;
      why = `${tired ? '睡得少或状态一般，今天先保持。' : ''}上次 ${r.length} 组都做满 ${e.hi} 下。不用每次加 2.5 kg：${lower ? '下肢可以加 2.5 kg' : '上肢每次加 1 kg 或 3 磅，更容易守住 4 下以上'}。加重后回到 ${e.lo} 下是正常的，之后再一下一下涨回 ${e.hi}。`;
    } else if (full) {
      add('rep', `每组 +1 下 → 自重 × ${e.hi + 1}`, '自重动作先加次数', 0, e.hi + 1); add('set', `加 1 组 → ${e.n + 1} 组`, '一个周期内最多用 1–2 次', 0, e.hi, e.n + 1); add('load', `负重 2.5 kg × ${e.lo}`, '腰挂或夹哑铃', 2.5, e.lo);
      rec = 'rep'; why = `上次 ${r.length} 组都做满 ${e.hi} 下。自重动作先加次数，稳定超过 ${e.hi + 2} 下再考虑负重。`;
    } else {
      const nr = Math.min(e.hi, minR + 1);
      add('rep', `重量不变，每组争取 ${nr} 下`, `上次最少 ${minR} 下`, w, nr);
      add('same', `按上次练 · ${wt(w)} × ${minR}`, '不调整', w, minR);
      if (w) add('down', `减到 ${wt(w - st)}，把 ${e.hi} 下做满`, '同重量卡住两次时再用', w - st, e.hi);
      rec = 'rep'; why = `上次 ${r.join(' / ')} 下，还没全部做满 ${e.hi} 下。重量先不动，每组多做 1 下，做满再加重。`;
    }
    const ai = (s.progAI || {})[e.name], opts = O.slice(0, 4);
    if (ai && opts.some(o => o.k === ai.rec)) { rec = ai.rec; why = ai.why; }
    return { opts, rec, why, by: ai ? `AI 判断 · ${this.aiName()}` : 'AI 建议 · 按你的记录' };
  }
  progAsk = async () => {
    const s = this.state, c = this.wCur(), e = c.e, P = c.t.P; if (!P || s.progBusy) return;
    const [w, r] = e.last, B = s.body, q = s.qc || {}, hh = HIST[e.name];
    this.setState({ progBusy: true });
    try {
      const t = await this.ai([{ role: 'system', content: PROG_SYS }, { role: 'user', content: `动作：${e.name}（${e.big ? '大动作' : '小动作'}，${e.lo}–${e.hi} 下 × ${e.n} 组）\n上次：${w ? w + ' kg' : '自重'} × ${r.join('/')}\n${hh ? '近几次最大重量：' + hh.map(x => `${x[0]} ${x[1]}kg×${x[2]}`).join('，') + '\n' : ''}昨晚睡眠：${B.sleep ?? '未记录'} 小时；今天精神：${['很累', '一般', '好'][q.energy] || '未记录'}；不适：${s.game.pain.join('、') || '无'}${s.health ? '；体检：血压、尿酸偏高' : ''}\n可选项：\n${P.opts.map(o => `${o.k}: ${o.l}`).join('\n')}` }]);
      const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
      if (!P.opts.some(o => o.k === j.rec)) throw new Error('bad');
      this.setState(st => ({ progAI: { ...(st.progAI || {}), [e.name]: { rec: j.rec, why: String(j.why) } }, prog: { ...(st.prog || {}), [e.name]: j.rec }, progBusy: false, wW: null, wR: null }));
    } catch (err) { this.setState({ progBusy: false }); this.note('AI 暂时不可用', '先按本地规则'); }
  };
  kcalOf() { const s = this.state, ex = this.plan().ex, bw = s.body.weight || s.profile.weight || 65; let sec = 300, n = 0; ex.forEach((e, i) => (s.wSets[i] || []).forEach(() => { n++; sec += 45 + (this.restSec(e) || 90); })); const min = Math.round(sec / 60); return { kcal: Math.round(5 * bw * min / 60 / 5) * 5, min, n, bw }; }
  hlLoad = name => { this.setState({ hlBusy: true }); setTimeout(() => this.setState({ hlBusy: false, health: { name, at: '10月12日', adj: {} } }), 1600); };
  tbFrac(x) { const t = this._tb, r = t.r, sc = t.sc, inner = r.width - 10 * sc; return Math.min((t.n - 1) / t.n, Math.max(0, (x - r.left - 5 * sc) / inner - 0.5 / t.n)); }
  rocketEl(c) {
    const h = React.createElement, cols = ['var(--color-accent)', 'var(--color-accent-300)', 'var(--color-text)', 'var(--color-accent-600)'];
    const conf = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, d = 90 + (i * 41 % 70); return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d) - 20, s: 5 + i % 4 * 2, c: cols[i % 4], d: (i % 6) * 0.03 }; });
    const smoke = Array.from({ length: 10 }, (_, i) => ({ x: Math.round((i - 4.5) * 24), y: -10 - (i % 3) * 16, d: i * 0.05 }));
    const rise = d => `dcRise .45s ${d}s both`;
    return h('div', { key: c.id, style: { position: 'absolute', inset: 0, zIndex: 8, overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-3)', padding: '0 var(--space-8)', background: 'color-mix(in srgb, var(--color-bg) 92%, transparent)', backdropFilter: 'blur(8px)', animation: 'dcFade .2s ease-out', textAlign: 'center' } },
      h('div', { style: { position: 'absolute', left: '50%', bottom: 110, marginLeft: -36, width: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', animation: 'dcLaunch 1.5s cubic-bezier(.5,0,.75,.2) forwards', pointerEvents: 'none', filter: 'drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 45%, transparent))' } },
        h('svg', { width: 72, height: 110, viewBox: '0 0 72 110' },
          h('path', { d: 'M17 58 L3 86 L19 80Z', fill: 'var(--color-accent)' }), h('path', { d: 'M55 58 L69 86 L53 80Z', fill: 'var(--color-accent)' }),
          h('path', { d: 'M36 2 C54 18 60 44 56 84 L16 84 C12 44 18 18 36 2Z', fill: 'var(--color-neutral-100)' }),
          h('path', { d: 'M36 2 C44 9 50 18 53 28 L19 28 C22 18 28 9 36 2Z', fill: 'var(--color-accent)' }),
          h('circle', { cx: 36, cy: 47, r: 9, fill: 'var(--color-bg)', stroke: 'var(--color-accent-600)', strokeWidth: 3 }),
          h('path', { d: 'M24 84 L48 84 L44 94 L28 94Z', fill: 'var(--color-neutral-400)' })),
        h('div', { style: { width: 24, height: 64, marginTop: -4, borderRadius: '50% 50% 50% 50% / 30% 30% 70% 70%', background: 'radial-gradient(ellipse at 50% 15%, var(--color-text) 0%, var(--color-accent) 35%, transparent 75%)', transformOrigin: '50% 0', animation: 'dcFlame .12s linear infinite' } })),
      ...smoke.map((p, i) => h('span', { key: 'm' + i, style: { position: 'absolute', left: '50%', bottom: 80, width: 40, height: 40, marginLeft: -20, borderRadius: '50%', background: 'color-mix(in srgb, var(--color-neutral-400) 40%, transparent)', '--dx': p.x + 'px', '--dy': p.y + 'px', opacity: 0, animation: `dcSmoke 1.2s ${0.15 + p.d}s ease-out forwards`, pointerEvents: 'none' } })),
      h('div', { style: { position: 'relative', width: 220, height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
        ...[0, 1].map(i => h('span', { key: 'b' + i, style: { position: 'absolute', inset: 20, borderRadius: '50%', border: '2px solid var(--color-accent)', opacity: 0, animation: `dcBurst 1.2s ${1.0 + i * 0.2}s ease-out` } })),
        ...conf.map((p, i) => h('span', { key: 'p' + i, style: { position: 'absolute', left: '50%', top: '50%', width: p.s, height: p.s, margin: -p.s / 2, borderRadius: i % 3 ? '50%' : '2px', background: p.c, '--dx': p.x + 'px', '--dy': p.y + 'px', opacity: 0, animation: `dcFly 1.2s ${1.0 + p.d}s cubic-bezier(.2,.7,.3,1) forwards` } })),
        c.meal ? h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 } },
          h('span', { style: { fontSize: 15, color: 'var(--color-neutral-300)', animation: rise(0.9) } }, c.title),
          h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 8, animation: 'dcCount .6s 1s cubic-bezier(.3,1.6,.5,1) both' } },
            h('span', { style: { fontSize: 72, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--color-accent)', fontVariantNumeric: 'tabular-nums', textShadow: '0 0 30px color-mix(in srgb, var(--color-accent) 50%, transparent)' } }, c.num),
            h('span', { style: { fontSize: 18, fontWeight: 500, color: 'var(--color-neutral-200)' } }, c.unit))) :
        h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', animation: 'dcCount .6s 1s cubic-bezier(.3,1.6,.5,1) both' } },
          c.prev != null ? h('div', { style: { position: 'relative', height: 72, minWidth: 120, overflow: 'hidden', display: 'flex', justifyContent: 'center', alignItems: 'center' } },
            h('span', { style: { position: 'absolute', fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--color-neutral-400)', fontVariantNumeric: 'tabular-nums', animation: 'dcRollOut .3s 1.3s cubic-bezier(.5,0,.75,0) forwards' } }, String(c.prev)),
            h('span', { style: { fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--color-accent)', fontVariantNumeric: 'tabular-nums', textShadow: '0 0 30px color-mix(in srgb, var(--color-accent) 50%, transparent)', animation: 'dcRollIn .55s 1.5s cubic-bezier(.3,1.6,.5,1) both' } }, c.num))
          : h('span', { style: { fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--color-accent)', fontVariantNumeric: 'tabular-nums', textShadow: '0 0 30px color-mix(in srgb, var(--color-accent) 50%, transparent)' } }, c.num),
          h('span', { style: { fontSize: 13, color: 'var(--color-neutral-300)', marginTop: 6 } }, c.unit))),
      c.meal ? h('div', { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: 8, animation: rise(1.3) } },
        h('div', { style: { position: 'relative', height: 8, borderRadius: 4, background: 'var(--color-neutral-800)', overflow: 'hidden' } },
          c.meal.a < c.meal.t ? h('div', { style: { position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.min(100, c.meal.a / c.meal.t * 100) + '%', borderRadius: 4, background: 'var(--color-accent-700)' } }) : null,
          h('div', { style: { position: 'absolute', top: 0, bottom: 0, left: (c.meal.a < c.meal.t ? c.meal.a / c.meal.t * 100 : 0) + '%', width: (c.meal.a < c.meal.t ? Math.min(100, c.meal.b / c.meal.t * 100) - c.meal.a / c.meal.t * 100 : 100) + '%', borderRadius: 4, background: 'var(--color-accent)', transformOrigin: '0 50%', animation: 'dcGrow .8s 1.5s cubic-bezier(.3,.8,.3,1) both' } })),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 13, fontVariantNumeric: 'tabular-nums' } },
          h('span', { style: { color: 'var(--color-neutral-200)' } }, `今天 ${c.meal.b} / ${c.meal.t} g`),
          h('span', { style: { color: c.meal.b >= c.meal.t ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' } }, c.meal.b >= c.meal.t ? '已达标' : `还差 ${c.meal.t - c.meal.b} g`))) : null,
      c.meal ? null : h('span', { style: { fontSize: 28, fontWeight: 500, letterSpacing: '-0.015em', animation: rise(1.2) } }, c.title),
      c.meal ? null : h('span', { style: { fontSize: 14, lineHeight: 1.6, color: 'var(--color-neutral-400)', animation: rise(1.3), textWrap: 'pretty' } }, c.sub),
      c.week ? h('div', { style: { display: 'flex', gap: 10, marginTop: 'var(--space-2)', animation: rise(1.6) } }, ...c.week.map((d, i) => h('div', { key: 'w' + i, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 } },
        h('span', { style: { fontSize: 11, color: d.today ? 'var(--color-accent-200)' : 'var(--color-neutral-500)' } }, d.l),
        h('span', { style: { width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 13, fontWeight: 600, boxShadow: d.today ? '0 0 18px color-mix(in srgb, var(--color-accent) 70%, transparent)' : 'none', animation: d.today ? 'dcPop .55s 2s cubic-bezier(.3,1.6,.5,1) both' : 'none' } }, '✓')))) : null,
      c.mile ? h('div', { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'var(--space-2)', animation: rise(1.75) } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12 } }, h('span', { style: { color: 'var(--color-neutral-400)' } }, c.mile.l), h('span', { style: { color: 'var(--color-neutral-200)', fontVariantNumeric: 'tabular-nums' } }, c.mile.v)),
        h('div', { style: { height: 6, borderRadius: 3, background: 'var(--color-neutral-800)', overflow: 'hidden' } }, h('div', { style: { height: '100%', width: c.mile.pct + '%', borderRadius: 3, background: 'var(--color-accent)', transformOrigin: '0 50%', animation: 'dcGrow .8s 2.1s cubic-bezier(.3,.8,.3,1) both' } }))) : null,
      c.gain || c.chip ? h('span', { style: { padding: '6px 16px', borderRadius: 999, border: '1px solid var(--color-accent)', color: 'var(--color-accent-200)', fontSize: 17, fontWeight: 500, boxShadow: '0 0 24px color-mix(in srgb, var(--color-accent) 30%, transparent)', animation: c.chip ? 'dcPop .5s 2.3s both' : rise(1.45) } }, c.chip || `+${c.gain} 积分`) : null,
      h('button', { onClick: () => this.setState({ celebrate: null }), style: { marginTop: 'var(--space-6)', width: '100%', height: 52, border: 0, borderRadius: 'var(--radius-md)', background: 'var(--color-accent)', color: 'var(--color-on-accent)', fontFamily: 'inherit', fontSize: 17, fontWeight: 600, cursor: 'pointer', animation: rise(1.6) } }, '继续'));
  }
  vV8() {
    const s = this.state, sc = s.screen, F = { ...DEF_FEAT, ...(s.feat || {}) }, B = s.body, q = s.qc || {};
    const sel = on => ({ bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-300)', bg: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent' });
    const out = { isPrivacy: sc === 'privacy', isMeHealth: sc === 'meHealth', obHealth: () => this.go('meHealth', 'onboard') };
    Object.assign(out, {
      pvItems: PV_ITEMS.map(([t, d]) => ({ t, d })), pvRefused: !!s.pvRefused, pvNotRefused: !s.pvRefused,
      pvAgree: () => this.setState({ privacy: true, pvRefused: false, screen: s.onboarded ? 'home' : 'onboard', back: null }),
      pvRefuse: () => this.setState({ pvRefused: true }), pvBack: () => this.setState({ pvRefused: false }),
      pvExit: () => this.note('已退出', '原型模拟：小程序关闭'), pvDoc: () => this.note('协议全文', '正式版用 web-view 打开')
    });
    const WG = this.waterGoal(), wg = WG.g, wv = B.water || 0;
    const setQ = (k, v) => { const was = q[k] != null; this.setState(st => ({ qc: { ...(st.qc || {}), [k]: v } })); if (!was) this.award(5, '已记录 · AI 会参考'); };
    const chip = (l, on, fn) => ({ l, on: fn, ...sel(on) }), pain = s.game.pain;
    const rows = [
      { l: '体重', v: B.weight != null ? `${f1(B.weight)} kg` : '还没称', done: q.weight != null, opts: q.weight != null ? [chip('改', false, () => this.openPad('body.weight', '体重', 'kg', B.weight, 1))] : [chip('同昨天', false, () => setQ('weight', true)), chip('改', false, () => { setQ('weight', true); this.openPad('body.weight', '体重', 'kg', B.weight, 1); })] },
      { l: '睡眠', v: q.sleep != null ? `${f1(B.sleep)} 小时` : '还没记', done: q.sleep != null, opts: [6, 7, 8].map(hr => chip(hr === 8 ? '8h+' : hr + 'h', q.sleep != null && B.sleep === hr, () => { this.setState(st => ({ body: { ...st.body, sleep: hr } })); setQ('sleep', true); })) },
      { l: '精神', v: q.energy != null ? ['很累', '一般', '很好'][q.energy] : '还没记', done: q.energy != null, opts: ['累', '一般', '好'].map((l, i) => chip(l, q.energy === i, () => setQ('energy', i))) },
      { l: '喝水', v: `${wv.toLocaleString()} / ${wg.toLocaleString()} ml`, done: wv >= wg, subOn: true, sub: `推荐 ${wg.toLocaleString()} ml · 自动调节 ${s.wtOpen ? '收起' : '›'}`, subGo: () => this.setState({ wtOpen: !this.state.wtOpen }), expOn: !!s.wtOpen, exp: WG.parts.map(([l, v], i) => ({ l, v: (i && v > 0 ? '+' : '') + v.toLocaleString() + ' ml' })).concat([{ l: '今天推荐', v: wg.toLocaleString() + ' ml' }]), opts: [chip('+1 杯', false, () => { this.note('+250 ml', `喝水 ${(wv + 250).toLocaleString()} / ${wg.toLocaleString()} ml`); this.addWater(250, wg); })] },
      { l: '补剂', v: [s.supp.whey && '蛋白粉', s.supp.creatine && '肌酸'].filter(Boolean).join('·') || '没吃', done: !!(s.supp.whey || s.supp.creatine), opts: [['whey', '蛋白粉'], ['creatine', '肌酸']].map(([k, l]) => chip(l, !!s.supp[k], () => this.setState(st => ({ supp: { ...st.supp, [k]: !st.supp[k] } })))) },
      { l: '身体', v: pain.length ? `${pain.join('、')}不适` : q.body != null ? '没事' : '还没记', done: q.body != null || pain.length > 0, opts: pain.length ? [chip('改', true, () => this.setState({ painSheet: true }))] : [chip('没事', q.body != null, () => setQ('body', true)), chip('有点', false, () => this.setState({ painSheet: true }))] }
    ];
    out.qcRows = rows.map(r => ({ subOn: false, sub: '', subGo: null, expOn: false, exp: [], ...r, mark: r.done ? '✓' : '', mbd: r.done ? 'var(--color-accent)' : 'var(--color-neutral-600)', mbg: r.done ? 'var(--color-accent)' : 'transparent', fg: r.done ? 'var(--color-text)' : 'var(--color-neutral-500)' }));
    out.qcProg = `${rows.filter(r => r.done).length} / ${rows.length}`;
    const ex = this.plan().ex, c = this.wCur(), e = c.e, pz = this.painOf(e.name), nE = this.nOf(e);
    const wuKey = `${s.dayIdx}-${s.wEx}`, wuT = s.wu[wuKey] || [], tw = c.t.w || 0, wuL = [];
    if (tw > 0 && !pz) (e.big ? [...(tw >= 40 ? [[20, 10, '空杆']] : []), [r25(tw * .5), 5], [r25(tw * .7), 3], [r25(tw * .85), 1]] : [[Math.round(tw * .5 * 2) / 2, 10]]).forEach(x => { if (x[0] > 0 && x[0] < tw && (!wuL.length || x[0] > wuL[wuL.length - 1][0])) wuL.push(x); });
    const wuPend = !s.wFin && wuL.length > 0 && !c.sets.length && wuT.length < wuL.length && !(s.wuSkip || {})[wuKey], wuNext = wuL[wuT.length];
    const P = c.t.P, tot = ex.reduce((a, x) => a + this.nOf(x), 0);
    Object.assign(out, {
      wTabs: ex.map((x, i) => { const n = s.wSets[i].length, on = i === s.wEx, nn = this.nOf(x), d = n >= nn; return { name: x.name, cnt: this.painOf(x.name) ? '暂停' : d ? '✓' : `${n}/${nn}`, bd: on ? 'var(--color-accent)' : 'var(--color-divider)', bg: on ? 'color-mix(in srgb, var(--color-accent) 16%, transparent)' : 'transparent', fg: on ? 'var(--color-accent-100)' : d ? 'var(--color-neutral-500)' : 'var(--color-neutral-300)', cntFg: d ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', go: () => this.setState({ wEx: i, wW: null, wR: null, wFin: false }) }; }),
      wProgPct: Math.round(ex.reduce((a, x, i) => a + Math.min(s.wSets[i].length, this.nOf(x)), 0) / tot * 100),
      wRange: `${reqOf(e) ? '必练' : '选练'} · ${e.lo}–${e.hi} 下 × ${nE} 组`,
      pgOn: !!P && !pz, pgOff: !P,
      pgBy: s.progBusy ? 'AI 正在判断…' : P ? P.by : '', pgWhy: P ? P.why : '', pgAskTxt: s.progBusy ? '判断中…' : 'AI 重新判断', pgAsk: this.progAsk,
      pgOpts: P ? P.opts.map(o => { const on = o.k === c.t.k; return { l: o.l, sub: o.sub, tag: o.k === P.rec ? '推荐' : '', bd: on ? 'var(--color-accent)' : 'var(--color-divider)', bg: on ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)' : 'transparent', dot: on ? 'var(--color-accent)' : 'transparent', fg: on ? 'var(--color-accent-100)' : 'var(--color-text)', pick: () => this.setState(st => ({ prog: { ...(st.prog || {}), [e.name]: o.k }, wW: null, wR: null })) }; }) : [],
      wFeelOn: !pz && !wuPend, wFeelBtn: '余力是什么？', wFeelToggle: () => this.setState({ glOn: true }),
      wFeels: ['还能做 3 下+', '还剩 1–2 下', '做到力竭'].map((l, i) => ({ l, ...sel(s.wFeel === i), pick: () => this.setState({ wFeel: i }) })),
      wFailOn: s.wFeel === 2 && !pz && !wuPend,
      wuPending: wuPend, wNotPaused: !pz && !wuPend,
      wuHead: `热身 ${Math.min(wuT.length + 1, wuL.length)} / ${wuL.length} · 不计入成绩`, wuSkipGo: () => this.setState(st => ({ wuSkip: { ...(st.wuSkip || {}), [wuKey]: true } })),
      wuList: wuL.map((x, i) => { const dn = i < wuT.length, cur = i === wuT.length; return { w: x[2] || `${f1(x[0])} kg`, st: dn ? '✓ 完成' : `× ${x[1]}${cur ? ' · 现在' : ''}`, bd: cur ? 'var(--color-accent)' : 'var(--color-divider)', bg: dn ? 'var(--color-accent-900)' : cur ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)' : 'transparent', fg: dn ? 'var(--color-accent-200)' : 'var(--color-text)' }; }),
      wuNote: '轻重量把关节活动开，组间歇 1 分钟就够。热身不计入成绩和容量。'
    });
    if (wuPend) Object.assign(out, { wPrimary: `完成热身 ${wuT.length + 1}：${wuNext[2] ? '空杆 20 kg' : f1(wuNext[0]) + ' kg'} × ${wuNext[1]}`, wSkipOn: false, wExtra: false,
      wOnPrimary: () => { this.setState(st => ({ wu: { ...st.wu, [wuKey]: [...(st.wu[wuKey] || []), wuT.length] }, wRest: { end: Date.now() + 60000, total: 60 }, now: Date.now() })); this.note('热身 ✓', wuT.length + 1 >= wuL.length ? '热身完成，下一组是正式组' : `还有 ${wuL.length - wuT.length - 1} 组热身`); } });
    const K = this.kcalOf();
    Object.assign(out, { kcBurn: String(K.kcal), kcHow: `力量训练按 MET 5 估算：5 × 体重 ${f1(K.bw)} kg × 约 ${K.min} 分钟（${K.n} 组 + 组间休息 + 热身）。误差约 ±20%，戴手环更准。` });
    const SL = ['早餐', '午餐', '晚餐', '加餐'], nx = SL.find(x => x !== '加餐' && !s.meals.some(m => m.slot === x)) || '加餐', fav = FAV[{ 早餐: 0, 午餐: 1, 晚餐: 2, 加餐: 3 }[nx]];
    Object.assign(out, {
      dqPhotoT: `拍${nx}`, dOnPhotoQuick: ev => { this.setState({ mealSlot: nx }); this.note('识别中', 'AI 正在认菜…'); this.dOnPhoto(ev); },
      dqSame: () => this.setState({ mealSlot: nx }, () => this.addMeal(fav[1], fav[2], fav[3], '照搬昨天' + nx + ' · 一键记')), dqSameT: '照搬昨天' + nx, dqSameSub: fav[1],
      ...this.vCapture(nx)
    });
    const END = pd(R_END), dOf = t => { const [m, d] = t.split('/').map(Number); return new Date(2026, m - 1, d); }, dd = (a, b) => Math.round((b - a) / 864e5) + 1, W = 354, H = 140, Pd = 16;
    const build = (rows, rg, selI, setSel, fmt, dfmt) => {
      const days = { w1: 7, m1: 30, m3: 90 }[rg] || 0, from = days ? new Date(END - (days - 1) * 864e5) : null, R = from ? rows.filter(r => r.d >= from) : rows, use = R.length >= 2 ? R : rows.slice(-2);
      const vs = use.map(r => r.v), mn = Math.min(...vs), mx = Math.max(...vs), sp = (mx - mn) || 1, n = use.length, step = (W - 2 * Pd) / (n - 1);
      const pts = use.map((r, i) => ({ x: Math.round(Pd + i * step), y: Math.round(Pd + 4 + (1 - (r.v - mn) / sp) * (H - 2 * Pd - 10)) }));
      const si = selI != null && selI < n ? selI : null, lb = n > 8 ? [0, Math.floor(n / 2), n - 1] : use.map((_, i) => i);
      const tip = si != null ? (() => { const p = pts[si], r = use[si], rx = Math.min(W - 108, Math.max(0, p.x - 54)), ry = p.y > 64 ? p.y - 56 : p.y + 14; return { x: p.x, rx, ry, tx: rx + 10, ty1: ry + 19, ty2: ry + 35, t1: fmt(r), t2: `${r.lbl}${si > 0 ? ' · 较上次 ' + (dfmt ? dfmt(r, use[si - 1]) : (r.v - use[si - 1].v >= 0 ? '+' : '') + f1(Math.round((r.v - use[si - 1].v) * 10) / 10) + ' kg') : ''}` }; })() : null;
      return { pts: pts.map(p => p.x + ',' + p.y).join(' '), hits: pts.map((p, i) => ({ x: Math.round(p.x - step / 2), w: Math.max(6, Math.round(step)), tap: () => setSel(si === i ? null : i) })),
        dots: pts.map((p, i) => ({ x: p.x, y: p.y, r: si === i ? 5.5 : n > 12 ? (i === n - 1 ? 3.5 : 0) : 3.5, d: lb.includes(i) ? use[i].lbl : '' })), tipOn: !!tip, tip: tip || {}, first: use[0], last: use[n - 1], n, span: dd(use[0].d, use[n - 1].d), info: `${md(use[0].d)} – ${md(use[n - 1].d)} · ${dd(use[0].d, use[n - 1].d)} 天` };
    };
    const hd = HIST[s.hEx] || HIST['平板卧推'];
    const ec = build(hd.map(([lbl, w, r]) => ({ d: dOf(lbl), lbl, v: w + r * 0.01, w, r })), s.hxRg || 'm3', s.hxSel, i => this.setState({ hxSel: i }), r => `${f1(r.w)} kg × ${r.r}`, (a, b) => a.w > b.w ? `+${f1(a.w - b.w)} kg` : a.w < b.w ? `−${f1(b.w - a.w)} kg` : a.r > b.r ? `+${a.r - b.r} 下` : a.r < b.r ? `−${b.r - a.r} 下` : '持平');
    const bc = build(BW_ALL, s.bwRg || 'm1', s.bwSel, i => this.setState({ bwSel: i }), r => `${f1(r.v)} kg`);
    const rgs = (list, key, def, selKey) => list.map(([k, l]) => ({ l, ...sel((s[key] || def) === k), pick: () => this.setState({ [key]: k, [selKey]: null }) }));
    const dlt = v => `${v >= 0 ? '+' : ''}${f1(Math.round(v * 10) / 10)}`;
    Object.assign(out, {
      hxRgs: rgs([['m1', '近 30 天'], ['m3', '近 90 天'], ['all', '全部']], 'hxRg', 'm3', 'hxSel'), bwRgs: rgs([['w1', '近 7 天'], ['m1', '近 30 天'], ['all', '全部']], 'bwRg', 'm1', 'bwSel'),
      hxPts: ec.pts, hxHits: ec.hits, hxDots: ec.dots, hxTipOn: ec.tipOn, hxTip: ec.tip, hxInfo: `${ec.info} · ${ec.n} 次训练 · 点曲线看每次重量`, hxNow: `${f1(ec.last.w)} kg × ${ec.last.r}`, hxGain: `${ec.span} 天 ${dlt(ec.last.w - ec.first.w)} kg`,
      bwPts: bc.pts, bwHits: bc.hits, bwDots: bc.dots, bwTipOn: bc.tipOn, bwTip: bc.tip, bwInfo: `${bc.info} · 早上空腹 · 点曲线看当天体重`, bwNow: `${f1(bc.last.v)} kg`, bwGain: `${bc.span} 天 ${dlt(bc.last.v - bc.first.v)} kg`
    });
    const parse = t => { const [m, d] = t.split(' ')[0].split('/').map(Number); return new Date(2026, m - 1, d); };
    const mon = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
    const firstW = x => { const m = /([\d.]+)/.exec((x.ex[0] || [])[1] || ''); return m ? +m[1] : 0; };
    const groups = []; s.sess.forEach(x => { const k = mon(parse(x.d)); let g = groups.find(y => y.k === k); if (!g) groups.push(g = { k, items: [] }); g.items.push(x); });
    const thisMon = mon(END);
    Object.assign(out, {
      hxWeeks: groups.slice(0, s.hxAll || s.hxEdit ? 99 : 2).map(g => { const diff = Math.round((thisMon - g.k) / 6048e5), vol = g.items.reduce((a, x) => a + (x.vol || 0), 0);
        return { h: diff === 0 ? '本周' : diff === 1 ? '上周' : `${md(new Date(g.k))} 那周`, sub: `${g.items.length} 次${vol ? ` · 容量 ${vol.toLocaleString()} kg` : ''}`,
          items: g.items.map(x => { const d = parse(x.d), open = !!s.hxOpen[x.id], older = s.sess.filter(y => y.t === x.t && parse(y.d) < d), e0 = x.ex[0] || ['', ''];
            return { day: String(d.getDate()), wd: x.d.split(' ')[1] || '', t: x.t, pr: older.length > 0 && firstW(x) > Math.max(...older.map(firstW)), hl: `${e0[0]} ${String(e0[1]).replace(' × ', ' kg × ').replace('自重 kg', '自重')}`, m: `${x.ex.length} 个动作${x.vol ? ` · 容量 ${x.vol.toLocaleString()} kg` : ' · 补录'}`, open, chev: open ? 'rotate(90deg)' : 'none', toggle: () => this.sessToggle(x.id), del: () => this.sessDel(x.id), ex: x.ex.map(([n, v], k2) => ({ n, v, del: () => this.sessExDel(x.id, k2) })) }; }) }; }),
      hxMoreOn: !s.hxEdit && groups.length > 2, hxMoreTxt: s.hxAll ? '收起' : `展开全部 ${s.sess.length} 次`
    });
    const MIL = { '深蹲': [1, '1× 体重'], '平板卧推': [.75, '0.75× 体重'], '硬拉': [1.25, '1.25× 体重'], '杠铃肩推': [.5, '0.5× 体重'] }, bw = s.profile.weight || 65;
    const prDays = { m1: 30, m3: 90 }[s.prRg || 'all'] || 0, prFrom = prDays ? new Date(END - (prDays - 1) * 864e5) : null;
    Object.assign(out, {
      prRgs: rgs([['m1', '近 30 天'], ['m3', '近 90 天'], ['all', '全部']], 'prRg', 'all', 'hxSel'),
      prInfo: prFrom ? `${md(prFrom)} – ${md(END)} · ${prDays} 天内的最好成绩` : `${md(pd(R_START))} – ${md(END)} · 共 ${dd(pd(R_START), END)} 天`,
      prMain: Object.entries(HIST).map(([n, v]) => { const V = prFrom ? v.filter(x => dOf(x[0]) >= prFrom) : v, U = V.length ? V : v.slice(-1); let b = U[0]; U.forEach(x => { if (e1rm(x[1], x[2]) > e1rm(b[1], b[2])) b = x; }); const g = e1rm(b[1], b[2]) - e1rm(U[0][1], U[0][2]), ml = MIL[n], tg = ml ? bw * ml[0] : 0;
        return { n, best: `${f1(b[1])} kg × ${b[2]}`, rm: `估算 1RM ${f1(e1rm(b[1], b[2]))} kg · ${b[0]}`, gain: g > 0.05 ? `↑ ${f1(g)} kg` : '持平', gFg: g > 0.05 ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', ml: ml ? `目标 ${ml[1]} · ${f1(b[1])} / ${f1(tg)} kg` : '', pct: s.rIn && ml ? Math.min(100, Math.round(b[1] / tg * 100)) : 0, go: () => { this.setState({ hEx: n, hxSel: null }); this.go('history'); } }; }),
      prOther: [...new Map(s.plan.flatMap(d => d.ex).filter(e2 => !HIST[e2.name] && e2.last[1].length).map(e2 => [e2.name, { n: e2.name, best: `${e2.last[0] ? f1(e2.last[0]) + ' kg' : '自重'} × ${Math.max(...e2.last[1])}` }])).values()]
    });
    const cb = CYC.pr.map(([n, v]) => { const [a, b] = v.match(/[\d.]+/g).map(Number); return { n, a, b }; }), cmx = Math.max(...cb.map(x => x.b));
    Object.assign(out, { cyDots: Array.from({ length: 12 }, (_, i) => ({ i })), cyBars: cb.map(x => ({ n: x.n, old: Math.round(x.a / cmx * 100), gain: Math.round((x.b - x.a) / cmx * 100), d: `+${f1(x.b - x.a)} kg` })), cyBig: [['体重', '−1.9', 'kg'], ['腰围', '−3', 'cm']].map(([l, v, u]) => ({ l, v, u })) });
    const u = s.user || {};
    Object.assign(out, {
      uIn: !!u.logged, uOut: !u.logged, uNick: u.nick || '', uHasAv: !!u.avatar, uNoAv: !u.avatar, uAv: u.avatar || '', uInit: (u.nick || '我').slice(0, 1), uSub: '已登录 · 记录已同步到云端',
      uOnNick: ev => this.setState({ user: { ...u, nick: ev.target.value } }),
      uOnAvatar: ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return; const rd = new FileReader(); rd.onload = () => this.setState(st => ({ user: { ...st.user, avatar: rd.result } })); rd.readAsDataURL(f); },
      uLogin: () => { if (s.loginBusy) return; this.setState({ loginBusy: true }); setTimeout(() => { this.setState({ loginBusy: false, user: { logged: true, nick: '', avatar: null } }); this.note('登录成功', '设置一下头像和昵称'); }, 700); }, uLoginTxt: s.loginBusy ? '登录中…' : '微信一键登录',
      acctRows: [['隐私政策', '我们收集什么、怎么用', () => this.note('隐私政策', '正式版用 web-view 打开')], ['用户协议', '使用规则和免责说明', () => this.note('用户协议', '正式版用 web-view 打开')], ['撤回隐私授权', '撤回后需要重新同意才能使用', () => this.setState({ privacy: false, pvRefused: false, screen: 'privacy', back: null })], ...(u.logged ? [['退出登录', '本机记录保留，云端数据不变', () => { this.setState({ user: { logged: false, nick: '', avatar: null } }); this.note('已退出登录', ''); }]] : []), ['注销账号', '7 天后永久删除云端全部数据', () => this.note('注销申请已提交', '7 天内登录可撤销')]].map(([l, d, go]) => ({ l, d, go }))
    });
    const hs = s.health;
    Object.assign(out, {
      hlNone: !hs && !s.hlBusy, hlBusy: !!s.hlBusy, hlHas: !!hs && !s.hlBusy,
      hlOnFile: ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (f) this.hlLoad(f.name); }, hlSample: () => this.hlLoad('2026 年度体检报告.pdf'),
      hlName: hs ? hs.name : '', hlAt: hs ? `上传于 ${hs.at} · AI 已读取` : '', hlDel: () => this.setState({ health: null }),
      hlItems: HL_ITEMS.map(([n, v, f]) => ({ n, v, f, fg: f === '正常' ? 'var(--color-neutral-500)' : 'var(--color-accent-200)' })),
      hlAdj: HL_ADJ.map(([t, why], i) => { const st = ((hs || {}).adj || {})[i], set = v => this.setState(x => ({ health: { ...x.health, adj: { ...(x.health.adj || {}), [i]: v } } })); return { t, why, open: !st, done: !!st, st: st === 'ok' ? '已采纳 · 写进训练计划' : '没采纳 · 计划不变', ok: () => { set('ok'); this.note('✓', '计划已调整'); }, no: () => set('no'), undo: () => set(null) }; })
    });
    const sp = s.phSplit ?? 50;
    {
      const H = PH_HIST, nH = H.length, ia = Math.min(s.phA ?? 0, nH - 1), ib = Math.min(s.phB ?? nH - 1, nH - 1), pose = 'front', A = H[ia], B = H[ib];
      const sid = (h, p) => `posture-${p}-${h[0].replace('/', '').padStart(4, '0')}`;
      const dl = h => `${h[0].split('/')[0]}月${h[0].split('/')[1]}日`;
      const day = h => `第 ${h[1]} 天`;
      const pk = s.phPick, pv = s.phView;
      const pres = [['第一次 vs 最新', 0, nH - 1], ['4 周前 vs 最新', Math.max(0, nH - 5), nH - 1], ['上周 vs 最新', nH - 2, nH - 1]];
      const MET = [['体重', 2, 'kg'], ['腰围', 3, 'cm'], ['胸围', 4, 'cm'], ['体脂率', 5, '%']];
      const delta = (a, b, u) => { const d = Math.round((b - a) * 10) / 10; return d === 0 ? '持平' : `${d > 0 ? '+' : '−'}${f1(Math.abs(d))} ${u}`; };
      Object.assign(out, {
        phHead: `${nH} 次 · ${dl(H[0])}起，每周一次`,
        phPoses: [['front', '正面'], ['side', '侧面'], ['back', '背面']].map(([k, l]) => ({ l, go: () => this.setState({ phPose: k }), bg: pose === k ? 'color-mix(in srgb, var(--color-accent) 18%, transparent)' : 'transparent', fg: pose === k ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' })),
        phModes: [['side', '并排'], ['slide', '滑动']].map(([k, l]) => ({ l, go: () => this.setState({ phMode: k }), bg: (s.phMode || 'side') === k ? 'color-mix(in srgb, var(--color-text) 10%, transparent)' : 'transparent', fg: (s.phMode || 'side') === k ? 'var(--color-text)' : 'var(--color-neutral-400)' })),
        phSide: (s.phMode || 'side') === 'side', phSlide: s.phMode === 'slide',
        phAk: day(A), phAd: dl(A), phBk: day(B), phBd: dl(B), phAid: sid(A, pose), phBid: sid(B, pose),
        phPickA: () => this.setState({ phPick: 'A' }), phPickB: () => this.setState({ phPick: 'B' }),
        phPres: pres.map(([l, a, b]) => { const on = a === ia && b === ib; return { l, go: () => this.setState({ phA: a, phB: b }), bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-300)' }; }),
        phSpan: `${dl(A)} → ${dl(B)} · 相隔 ${Math.abs(B[1] - A[1])} 天`,
        phCards: MET.map(([l, k, u]) => { const d = delta(A[k], B[k], u); return { l, a: `${f1(A[k])}`, b: `${f1(B[k])} ${u}`, d, fg: d === '持平' ? 'var(--color-neutral-300)' : 'var(--color-accent)' }; }),
        ...(() => {
          const RG = [['d1', '今天', 0], ['d3', '近 3 天', 2], ['w', '近 7 天', 7], ['m', '近 30 天', 30], ['q', '近 90 天', 90], ['all', '全部', 1e9]], rg = RG.find(r => r[0] === s.phRg), last = H[nH - 1][1];
          const inR = rg ? H.map((h, i) => [h, i]).filter(([h]) => last - h[1] <= rg[2]).reverse() : [], gn = s.phGridN || 4;
          return {
            phRgs: RG.map(([k, l]) => { const on = s.phRg === k; return { l, pick: () => this.setState({ phRg: on ? null : k, phGridN: 4 }), bd: on ? 'var(--color-accent)' : 'var(--color-divider)', bg: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-300)' }; }),
            phRgNone: !rg, phRgEmpty: !!rg && !inR.length, phRgHas: inR.length > 0,
            phGrid: inR.slice(0, gn).map(([h, i]) => ({ id: sid(h, pose), d: dl(h), k: day(h), tag: i === ia ? '左' : i === ib ? '右' : '', go: () => this.setState({ phView: i }) })),
            phGridMore: inR.length > gn, phGridMoreT: `加载更早的 ${Math.min(4, inR.length - gn)} 张`, phGridMoreGo: () => this.setState(st => ({ phGridN: (st.phGridN || 4) + 4 })),
            phCount: rg ? `${inR.length} 张${inR.length > gn ? ' · 已显示 ' + gn + ' 张' : ''}` : `共 ${nH} 张`
          };
        })(),
        phPickMore: (s.phPickN || 6) < nH, phPickMoreT: `加载更早的 ${Math.min(6, nH - (s.phPickN || 6))} 张`, phPickMoreGo: () => this.setState(st => ({ phPickN: (st.phPickN || 6) + 6 })),
        phPickOn: !!pk, phPickT: pk === 'A' ? '选左边的照片' : '选右边的照片',
        phPickList: H.map((h, i) => { const on = i === (pk === 'A' ? ia : ib), dis = i === (pk === 'A' ? ib : ia); return { id: sid(h, pose), d: dl(h), k: day(h), w: `${f1(h[2])} kg`, bd: on ? 'var(--color-accent)' : 'transparent', op: dis ? '.35' : '1', go: () => { if (dis) return; this.setState(pk === 'A' ? { phA: i, phPick: null } : { phB: i, phPick: null }); } }; }).reverse().slice(0, s.phPickN || 6),
        phViewOn: pv != null, phViewId: pv != null ? sid(H[pv], pose) : '', phViewT: pv != null ? `${day(H[pv])} · ${dl(H[pv])}` : '',
        phViewSub: pv != null ? `体重 ${f1(H[pv][2])} kg · 腰围 ${H[pv][3]} cm · 体脂约 ${H[pv][5]}%` : '',
        phSetA: () => this.setState(st => ({ phA: st.phView, phB: st.phView === (st.phB ?? nH - 1) ? (st.phA ?? 0) : st.phB, phView: null })),
        phSetB: () => this.setState(st => ({ phB: st.phView, phA: st.phView === (st.phA ?? 0) ? (st.phB ?? nH - 1) : st.phA, phView: null })),
        phClose: () => this.setState({ phPick: null, phView: null }),
        phShoot: () => this.note('拍照', '已保存 · 自动压缩到 500 KB 以内'),
        phShootT: s.supp.photo ? '本周已拍' : '拍本周'
      });
    }
    Object.assign(out, {
      phOn: !!s.phOn, phBtn: s.phOn ? '收起' : '打开', phToggle: () => this.setState({ phOn: !s.phOn }), phSplit: sp, phOnSplit: ev => this.setState({ phSplit: +ev.target.value }), phClip: `inset(0 ${100 - sp}% 0 0)`, phLine: `${sp}%`
    });
    const TB = [['home', '今天'], ['train', '训练'], ['diet', '饮食'], ['history', '进步'], ['me', '我的']].filter(([k2]) => k2 !== 'diet' || F.diet), nT = TB.length;
    const curI = Math.max(0, TB.findIndex(([k2]) => k2 === sc || (k2 === 'history' && sc === 'report'))), dr = s.tbDrag, pos = dr ? dr.pos : curI / nT, hot = dr ? Math.min(nT - 1, Math.max(0, Math.round(pos * nT))) : curI;
    Object.assign(out, {
      tabs: TB.map(([k2, l], i) => ({ label: l, ic: IC[k2], go: () => { if (Date.now() - (this._tbAt || 0) < 400) return; this.go(k2); }, fg: i === hot ? 'var(--color-accent-100)' : 'var(--color-neutral-400)', tf: i === hot ? 'scale(1.08)' : 'none' })),
      tbN: nT, tbPos: pos.toFixed(4), tbScale: '1', tbTr: dr && dr.moved ? 'none' : 'left .28s cubic-bezier(.2,.8,.2,1)',
      tbDown: ev => { const el = ev.currentTarget, r = el.getBoundingClientRect(); this._tb = { r, sc: r.width / (el.offsetWidth || r.width), n: nT, keys: TB.map(x => x[0]) }; try { el.setPointerCapture(ev.pointerId); } catch (e2) {} this.setState({ tbDrag: { pos: this.tbFrac(ev.clientX), moved: false, x0: ev.clientX } }); },
      tbMove: ev => { const d = this.state.tbDrag; if (!this._tb || !d) return; this.setState({ tbDrag: { ...d, pos: this.tbFrac(ev.clientX), moved: d.moved || Math.abs(ev.clientX - d.x0) > 6 } }); },
      tbUp: () => { const d = this.state.tbDrag, t = this._tb; if (!d || !t) return; const i = Math.min(t.n - 1, Math.max(0, Math.round(d.pos * t.n))); this._tb = null; this._tbAt = Date.now(); this.setState({ tbDrag: null }); if (t.keys[i] !== this.state.screen) this.go(t.keys[i]); try { navigator.vibrate && navigator.vibrate(8); } catch (e2) {} }
    });
    return out;
  }
  vV9(R) {
    var s = this.state, sc = s.screen, F = Object.assign({}, DEF_FEAT, s.feat || {}), self = this;
    var ex = this.plan().ex, c = this.wCur(), e = c.e, tv = s.trainView || 'focus';
    var o = { isHxBody: sc === 'hxBody', isHxLog: sc === 'hxLog', fabOn: sc === 'home' && !!F.chat };
    if (sc === 'hxBody') o.navTitle = '身体数据';
    if (sc === 'hxLog') { o.navTitle = '全部训练记录'; o.hxMoreOn = false; }
    if (sc === 'report') { o.navTitle = '进步'; }
    o.hxEditTxt = s.hxEdit ? '完成' : '管理';
    var qr = R.qcRows || [], pend = qr.filter(function (r) { return !r.done; }).map(function (r) { return r.l; });
    o.qcOpen = !!s.qcOpen; o.qcToggle = function () { self.setState({ qcOpen: !self.state.qcOpen }); };
    o.qcSum = pend.length ? '还没记：' + pend.slice(0, 3).join('、') + (pend.length > 3 ? ' 等' : '') : '今天都记好了';
    o.qcBtn = s.qcOpen ? '收起' : '记录 ›';
    o.hWeekGo = function () { self.go('mePlan', 'home'); };
    o.gWeek = (R.gWeek || []).map(function (d) { return Object.assign({}, d, { dot: d.mark === '休' || d.mark === '冻' ? 'var(--color-neutral-700)' : d.bg === 'transparent' ? (d.bd === 'var(--color-accent)' ? 'var(--color-accent-800)' : 'var(--color-neutral-800)') : 'var(--color-accent)' }); });
    var sdW = s.sched.days.slice().sort(function (a, b) { return a - b; }), byL = {};
    (R.gWeek || []).forEach(function (d) { byL[d.l] = d; });
    var nDone = 0, nPlan = 0;
    o.hWeekList = [0, 1, 2, 3, 4, 5, 6].map(function (wd) {
      var ti = sdW.indexOf(wd), train = ti >= 0, tag = train ? s.plan[ti % s.plan.length].day : '', l = WD[wd].slice(1), g0 = byL[l];
      var st = wd === TODAY_WD ? (s.wFin ? 'done' : train ? 'today' : 'rest') : wd < TODAY_WD ? (!train ? 'rest' : g0 && g0.sub !== '✓' ? 'miss' : 'done') : (train ? 'plan' : 'rest');
      if (train) nPlan++; if (st === 'done') nDone++;
      var S = { done: ['var(--color-accent)', 'var(--color-accent)', 'var(--color-on-accent)', '✓'], today: ['transparent', 'var(--color-accent)', 'var(--color-accent-200)', tag], plan: ['transparent', 'var(--color-neutral-600)', 'var(--color-neutral-300)', tag], miss: ['transparent', 'var(--color-neutral-700)', 'var(--color-neutral-500)', '–'], rest: ['transparent', 'transparent', 'var(--color-neutral-600)', '·'] }[st];
      return { l: l, lf: wd === TODAY_WD ? 'var(--color-text)' : 'var(--color-neutral-500)', bg: S[0], bd: S[1], fg: S[2], m: S[3] };
    });
    o.hWk = nDone + ' / ' + nPlan;
    o.obSkip = function () { self.setState({ onboarded: true, screen: 'home', back: null }); self.note('已用默认设置', '身高体重之后在「我的」里补'); };
    o.tvFocus = tv === 'focus'; o.tvList = tv === 'list';
    o.tvSeg = [['focus', '专注'], ['list', '列表']].map(function (p) { var on = tv === p[0]; return { l: p[1], go: function () { self.setState({ trainView: p[0] }); }, bg: on ? 'color-mix(in srgb, var(--color-accent) 18%, transparent)' : 'transparent', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' }; });
    o.wPos = '第 ' + (s.wEx + 1) + ' / ' + ex.length + ' 个动作';
    o.wListOpen = !!s.wListOpen; o.wPosChev = s.wListOpen ? 'rotate(180deg)' : 'none';
    o.wListToggle = function () { self.setState({ wListOpen: !self.state.wListOpen }); };
    o.wTabs = (R.wTabs || []).map(function (t) { return Object.assign({}, t, { go: function () { t.go(); self.setState({ wListOpen: false, feelAsk: false }); } }); });
    o.whyTxt = s.whyOpen ? '收起' : '为什么 ›'; o.whyToggle = function () { self.setState({ whyOpen: !self.state.whyOpen }); };
    var rejNow = !!(s.rej || {})[e.name];
    o.pgOn2 = !!s.whyOpen && !!R.pgOn && !rejNow; o.pgOff2 = !!s.whyOpen && (!!R.pgOff || (!!R.pgOn && rejNow));
    o.pgIgnore = function () { self.setState(function (st) { var r = Object.assign({}, st.rej || {}); r[e.name] = true; return { rej: r, wW: null, wR: null, whyOpen: false }; }); };
    o.rirOn = !s.rirSeen; o.rirOk = function () { self.setState({ rirSeen: true }); };
    var pz = this.painOf(e.name), lastSet = c.sets[c.sets.length - 1];
    o.feelAskOn = !!s.feelAsk && !!lastSet && !pz;
    o.feelChips = FEELS.map(function (l, i) { return { l: l, pick: function () { self.setState(function (st) { return { feelAsk: false, wSets: st.wSets.map(function (r, k) { return k === st.wEx ? r.map(function (x, j) { return j === r.length - 1 ? Object.assign({}, x, { f: FEELS[i] }) : x; }) : r; }) }; }); } }; });
    o.feelSkip = function () { self.setState({ feelAsk: false }); };
    o.wFailOn = !!lastSet && lastSet.f === FEELS[2] && !o.feelAskOn && !pz && !R.wuPending;
    var doSet = function () { self.setState({ wFeel: null }); self.wDone(); self.setState({ feelAsk: true }); };
    if (R.wOnPrimary === this.wDone) o.wOnPrimary = doSet;
    if (R.wOnExtra === this.wDone) o.wOnExtra = doSet;
    var nE = this.nOf(e), dn = c.sets.length;
    o.wSetDots = Array.from({ length: Math.max(nE, dn) }, function (_, i) { return i < dn ? { bg: 'var(--color-accent)', bd: 'var(--color-accent)' } : i === dn ? { bg: 'transparent', bd: 'var(--color-accent)' } : { bg: 'transparent', bd: 'var(--color-neutral-700)' }; });
    o.wSetNow = pz ? '今天暂停' : dn >= nE ? nE + ' 组都做完了' : '第 ' + (dn + 1) + ' 组 / 共 ' + nE + ' 组';
    o.wTgtMeta = '· 每组 ' + e.lo + '–' + e.hi + ' 下';
    var rq = reqOf(e);
    o.wReqTag = rq ? '必练' : '选练 · 可跳过'; o.wReqBd = rq ? 'var(--color-accent)' : 'var(--color-neutral-600)'; o.wReqBg = rq ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent'; o.wReqFg = rq ? 'var(--color-accent-200)' : 'var(--color-neutral-300)';
    o.wTabs = o.wTabs.map(function (t, i) { return Object.assign({}, t, { cnt: (reqOf(ex[i]) ? '必练 · ' : '选练 · ') + t.cnt }); });
    var wl = function (w) { return w ? f1(w) : '自重'; };
    o.wList = ex.map(function (x, i) {
      var sets = s.wSets[i] || [], n = self.nOf(x), cur = i === s.wEx, xp = self.painOf(x.name), lw = x.last[0], lr = x.last[1], rows = [];
      for (var j = 0; j < Math.max(n, sets.length); j++) { var d = sets[j], act = cur && j === sets.length && !xp;
        rows.push({ no: j + 1, prev: lr[j] != null ? wl(lw) + '×' + lr[j] : '—', v: d ? wl(d.w) + ' × ' + d.r : act ? wl(c.w) + ' × ' + c.r : '', mark: d ? '✓' : '', fg: d ? 'var(--color-text)' : 'var(--color-accent-200)', bg: act ? 'color-mix(in srgb, var(--color-accent) 12%, transparent)' : 'transparent', mbd: d ? 'var(--color-accent)' : 'var(--color-neutral-600)', mbg: d ? 'var(--color-accent)' : 'transparent' }); }
      return { name: x.name, sub: xp ? '今天暂停' : n + ' 组 · 每组 ' + x.lo + '–' + x.hi + ' 下', req: reqOf(x) ? '必练' : '选练', reqBd: reqOf(x) ? 'var(--color-accent)' : 'var(--color-neutral-600)', reqBg: reqOf(x) ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent', reqFg: reqOf(x) ? 'var(--color-accent-200)' : 'var(--color-neutral-300)', cnt: Math.min(sets.length, n) + ' / ' + n, bd: cur ? 'var(--color-accent)' : 'transparent', rows: rows, open: cur, shut: !cur, done: sets.length >= n, nameFg: sets.length >= n || xp ? 'var(--color-neutral-500)' : 'var(--color-text)', mark: sets.length >= n ? '✓' : xp ? '–' : String(i + 1), markFg: sets.length >= n ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', brief: xp ? '今天暂停' : sets.length >= n ? sets.map(function (d) { return d.r; }).join(' / ') + ' 下 · ' + wl(sets[0].w) : sets.length ? '做了 ' + sets.length + ' / ' + n + ' 组' : n + ' 组 · ' + (lw ? '上次 ' + wl(lw) : x.lo + '–' + x.hi + ' 下'), go: function () { self.setState({ wEx: i, wW: null, wR: null, feelAsk: false }); } };
    });
    o.finKcOpen = !!s.finKc; o.finKcTxt = s.finKc ? '收起' : '怎么算 ›'; o.finKcToggle = function () { self.setState({ finKc: !self.state.finKc }); };
    var SL = ['早餐', '午餐', '晚餐', '加餐'], nx = SL.find(function (x) { return x !== '加餐' && !s.meals.some(function (m) { return m.slot === x; }); }) || '加餐';
    o.dGroupsHas = (R.dGroups || []).filter(function (g) { return g.meals.length; }); o.dEmpty = !o.dGroupsHas.length;
    o.dEmptyTxt = '今天还没记。拍一张照就行，会自动归到' + nx + '。';
    o.dManual = function () { self.setState({ mealSheet: true, mealSlot: nx, recs: null }); };
    var parse = function (t) { var q = t.split(' ')[0].split('/').map(Number); return new Date(2026, q[0] - 1, q[1]); };
    var mon = function (d) { var x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return Math.round(x.getTime() / 864e5); };
    var tm = mon(pd(R_END)), twS = s.sess.filter(function (x) { return mon(parse(x.d)) === tm; }), lwS = s.sess.filter(function (x) { return mon(parse(x.d)) === tm - 7; });
    var vol = function (L) { return L.reduce(function (q, x) { return q + (x.vol || 0); }, 0); }, tv1 = vol(twS), lv1 = vol(lwS);
    var wk0 = (R.hxWeeks || []).find(function (w) { return w.h === '本周'; }), prN = wk0 ? wk0.items.filter(function (x) { return x.pr; }).length : 0;
    var liveN = !s.wFin && s.wSets.some(function (x) { return x.length; });
    o.hwDone = String(twS.length); o.hwGoal = '/ ' + s.sched.days.length + ' 次训练' + (liveN ? ' · 今天进行中' : '');
    o.hwStats = [
      { l: '训练容量', v: tv1 ? tv1.toLocaleString() + ' kg' : lv1 ? '上周 ' + lv1.toLocaleString() + ' kg' : '—', d: lv1 && tv1 ? '上周全周 ' + lv1.toLocaleString() + ' kg' : '本周练完自动累计', fg: 'var(--color-neutral-500)' },
      { l: '新纪录', v: prN ? prN + ' 次' : '—', d: prN ? '本周破纪录' : '练完自动统计', fg: prN ? 'var(--color-accent-300)' : 'var(--color-neutral-500)' }
    ];
    o.hxRecent = (R.hxWeeks || []).reduce(function (q, w) { return q.concat(w.items); }, []).slice(0, 3);
    o.hxLogGo = function () { self.setState({ hxAll: true }); self.go('hxLog', 'history'); };
    o.hxLinks = [['身体数据', (R.bwNow || '') + ' · ' + (R.bwGain || ''), function () { self.go('hxBody', 'history'); }, true], ['个人纪录', R.hxPRTxt || '', R.hxPR, F.pr], ['身体照片', PH_HIST.length + ' 次 · 选任意两天对比', function () { self.go('photo', 'history'); }, true], ['周期报告', R.cySub || '', R.cyOpen, F.cycle]].filter(function (x) { return x[3]; }).map(function (x) { return { l: x[0], v: x[1], go: x[2] }; });
    return o;
  }
  renderVals() {
    const s = this.state, sc = s.screen, T = this.targets();
    const tabsOf = ['home', 'train', 'diet', 'history', 'report', 'me'], TITLES = { onboard: '', home: '今天', train: `${this.plan().day} · 训练中`, diet: '饮食', history: '进步', report: '进步', me: '我的', api: 'AI 服务', chat: '问 AI 教练', meFeat: '功能开关', mePlan: '训练计划', meRemind: '提醒与休息', meData: '数据与账号', meGame: '积分与奖励', pr: '个人纪录', photo: '身体变化', privacy: '', meHealth: '体检报告' };
    const JL = [['onboard', '首次引导'], ['home', '今日首页'], ['train', '训练录入'], ['diet', '饮食录入'], ['history', '历史与进步曲线'], ['report', 'AI 分析报告'], ['me', '个人资料与目标'], ['api', 'AI 服务'], ['pr', '个人纪录'], ['photo', '身体变化'], ['meHealth', '体检报告'], ['privacy', '首次隐私授权'], ['meFeat', '功能开关'], ['chat', 'AI 对话']];
    const pp = s.pad, F = { ...DEF_FEAT, ...(s.feat || {}) }, cn = s.coldN, cd = cn ? 4 : 1;
    const v = {
      jumps: JL.map(([k, l]) => ({ label: l, go: () => this.go(k, ['train', 'diet', 'api', 'pr', 'photo', 'meFeat', 'chat', 'meHealth'].includes(k) ? ({ api: 'me', meFeat: 'me', meHealth: 'me', pr: 'history' }[k] || 'home') : null), bg: sc === k ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent', fg: sc === k ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' })),
      resetAll: this.resetAll, navTitle: TITLES[sc], navBack: !!s.back && !tabsOf.includes(sc), navNoBack: !(s.back && !tabsOf.includes(sc)), goBack: this.goBack,
      tabOn: tabsOf.includes(sc),
      offOn: !!s.offline, offLabel: s.offline ? '模拟：断网中' : '模拟：断网', cycleOff: () => this.setState({ offline: !s.offline }),
      undoOn: !!s.undo, undoTxt: s.undo ? s.undo.l : '', doUndo: this.doUndo,
      tabs: [['home', '今天'], ['train', '训练'], ['diet', '饮食'], ['history', '进步'], ['me', '我的']].filter(([k]) => k !== 'diet' || F.diet).map(([k, l]) => { const on = sc === k || (k === 'history' && sc === 'report'); return { label: l, ic: IC[k], go: () => this.go(k), fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', bg: on ? 'color-mix(in srgb, var(--color-accent) 18%, transparent)' : 'transparent' }; }),
      pgSeg: [['history', '曲线与记录'], ['report', 'AI 分析']].map(([k, l]) => ({ l, go: () => this.go(k), bg: sc === k ? 'color-mix(in srgb, var(--color-accent) 18%, transparent)' : 'transparent', fg: sc === k ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' })),
      glOn: !!s.glOn, glOpen: () => this.setState({ glOn: true }), glClose: () => this.setState({ glOn: false }), glList: GLOSS.map(([k, v]) => ({ k, v })),
      missLabel: ['模拟：漏练一次', '模拟：两周没完成计划', '模拟：断训 14 天', '模拟：昨天没练完', '恢复正常'][s.game.sim], cycleMiss: this.cycleMiss,
      celebrateEl: this.celebrateEl(), toastEl: this.toastEl(),
      padOn: !!pp, padLabel: pp ? pp.label : '', padUnit: pp ? pp.unit : '', padVal: pp ? (pp.buf || '—') : '',
      padKeys: KEYS.map(k => ({ k, on: () => this.padKey(k), fg: k === '.' && pp && !pp.dec ? 'var(--color-neutral-700)' : 'var(--color-text)' })),
      padOk: this.padOk, padClose: this.padClose,
      isOnboard: sc === 'onboard', isHome: sc === 'home', isTrain: sc === 'train', isDiet: sc === 'diet', isHistory: sc === 'history' && cn == null, isReport: sc === 'report' && cn == null, isMe: sc === 'me', isApi: sc === 'api',
      isHistoryCold: sc === 'history' && cn != null, isReportCold: sc === 'report' && cn != null,
      coldLabel: cn == null ? '新用户模拟：关' : cn === 0 ? '新用户模拟：第 1 天' : '新用户模拟：第 4 天', cycleCold: this.cycleCold,
      coldK: cn == null ? '' : `开始使用第 ${cd} 天 · 已练 ${cn} 次`,
      coldSteps: [[cn >= 1, '完成第 1 次训练', '记下每个动作的起始重量，训练记录从这里开始', '还差 1 次'], [cn >= 3, '完成第 3 次训练', '进步曲线出现，能看到重量和次数的变化', `还差 ${3 - (cn || 0)} 次`], [cn >= 3 && cd >= 7, '记录满 7 天', '生成第一份 AI 周报，附带下周调整建议', `还差 ${7 - cd} 天`]].map(([ok, t, d, left], i) => ({ t, d, st: ok ? '已完成' : left, mark: ok ? '✓' : String(i + 1), bd: ok ? 'var(--color-accent)' : 'var(--color-neutral-600)', fg: ok ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' })),
      coldBars: [['训练', cn || 0, 3, '次'], ['记录天数', cd, 7, '天']].map(([l, n, m, u]) => ({ l, v: `${Math.min(n, m)} / ${m} ${u}`, pct: Math.round(Math.min(n, m) / m * 100) })),
      coldWill: ['训练：每个动作是在稳步进步，还是卡住了', '饮食：哪几天蛋白质和热量没达标，缺在哪一餐', '下周建议：每条都写明依据，直接参考'].map(t => ({ t })),
      coldBtn: cn ? `开始第 ${cn + 1} 次训练` : '开始第一次训练', coldGo: () => this.go('train', 'home'),
      fDiet: F.diet, fChat: F.chat, hChat: () => this.go('chat', 'home'),
      isChat: sc === 'chat', chatGate: sc === 'chat' && !s.chatAgreed, chatAgree: () => this.setState({ chatAgreed: true }),
      chatTerms: CHAT_TERMS.map((t, i) => ({ n: String(i + 1), t })), chatSugs: CHAT_SUGS.map(q => ({ q, go: () => this.chatSend(q) })),
      chatEmpty: !(s.chat || []).length && !s.chatBusy, chatHas: (s.chat || []).length > 0, chatClear: () => this.setState({ chat: [] }), chatRef: this.chatRef,
      chatMsgs: (s.chat || []).map(m => ({ t: m.t, isU: m.role === 'user', isA: m.role !== 'user', warn: !!m.warn, fg: m.err ? 'var(--color-neutral-400)' : 'var(--color-neutral-100)' })),
      chatBusy: !!s.chatBusy, chatIn: s.chatIn || '', chatOnIn: ev => this.setState({ chatIn: ev.target.value }), chatKey: ev => { if (ev.key === 'Enter' && !(ev.nativeEvent && ev.nativeEvent.isComposing)) this.chatSend(); },
      chatGo: () => this.chatSend(), chatSendOp: (s.chatIn || '').trim() && !s.chatBusy ? 1 : 0.45, chatQuota: this.aiLabel(),
      fQuick: F.quick, fNoQuick: !F.quick, fPR: F.pr, fGame: F.game, fCycle: F.cycle, fReport: F.report,
      painEntry: () => this.setState({ painSheet: true }), isMeFeat: sc === 'meFeat',
      featList: FEATS.map(([k, l, d]) => ({ l, d, t: F[k] ? '开' : '关', fg: F[k] ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', tog: () => this.setState({ feat: { ...F, [k]: !F[k] } }) })),
      featPresets: [['精简：只留核心', false], ['全部打开', true]].map(([l, on]) => { const cur = FEATS.every(([k]) => F[k] === on); return { l, bd: cur ? 'var(--color-accent)' : 'var(--color-divider)', fg: cur ? 'var(--color-accent-200)' : 'var(--color-neutral-300)', pick: () => this.setState({ feat: Object.fromEntries(FEATS.map(([k]) => [k, on])) }) }; })
    };
    v.navTitle = sc === 'home' ? '' : v.navTitle;
    const R = Object.assign(v, this.vGame(), this.vSheets(), this.vOnboard(T), this.vHome(T), this.vTrain(), this.vDiet(T), this.vHistory(), this.vReport(), this.vMe(T), this.vApi(), this.vNew(), this.vV8());
    return Object.assign(R, this.vV9(R), this.vCk(R));
  }
  vCk(R) {
    const s = this.state, ck = s.ck || { done: false, streak: 12 }, q = s.qc || {}, F = { ...DEF_FEAT, ...(s.feat || {}) };
    const st = (R.qcRows || []).filter(r => ['睡眠', '精神', '身体'].includes(r.l)), nSt = st.filter(r => r.done).length, ok = nSt === st.length;
    const slots = [...new Set(s.meals.map(m => m.slot))], nM = slots.length;
    const tired = q.energy === 0 || (q.sleep != null && s.body.sleep <= 6);
    const rest = dayCalc(s.sched.days, s.plan.length).rest;
    const ai = rest ? (ok ? '休息日：AI 会参考睡眠和身体状态，安排下次训练的重量。' : '休息日也记一下，AI 会据此安排下次训练。') : !ok ? '填完这三项，AI 会按你今天的状态调整重量和组数。不填就按默认计划。' : tired ? '今天状态一般：AI 会把加重改成保持，组间多休息 30 秒。' : '状态不错：今天按计划加重，卧推目标 40 kg × 6。';
    const next = ck.streak + 1;
    return {
      ckSheetOn: s.screen === 'home' && !!s.privacy && !!s.onboarded && !ck.done && !s.ckLater && !rest,
      ckCardOn: s.screen === 'home' && !ck.done && (!!s.ckLater || rest), ckCardT: rest ? '休息日 · 记个状态就算打卡' : '今天还没打卡', ckDoneOn: s.screen === 'home' && !!ck.done,
      ckStreak: `已连续打卡 ${ck.streak} 天`, ckStreakDone: `已打卡 · 连续 ${ck.streak} 天`,
      ckCardSub: `状态 ${nSt}/${st.length}` + (F.diet ? ` · 饮食 ${nM} 餐` : '') + ` · 打卡后连续 ${next} 天`,
      ckRows: st, ckStProg: `${nSt} / ${st.length}`, ckAi: ai, ckAiFg: ok ? 'var(--color-accent-200)' : 'var(--color-neutral-400)',
      ckDiet: !!F.diet, ckMealSum: nM ? `已记 ${slots.join('、')}` : '今天还没记',
      ckSlots: ['早餐', '午餐', '晚餐', '加餐'].map(l => { const on = slots.includes(l); return { l, mark: on ? '✓' : '', bd: on ? 'var(--color-accent)' : 'var(--color-neutral-600)', bg: on ? 'var(--color-accent)' : 'transparent', fg: on ? 'var(--color-text)' : 'var(--color-neutral-500)' }; }),
      ckMealGo: () => this.setState({ ckLater: true }, () => this.go('diet', 'home')),
      ckBtn: ok ? `打卡 · 第 ${next} 天` : `还差 ${st.length - nSt} 项`, ckBtnBg: ok ? 'var(--color-accent)' : 'var(--color-neutral-800)', ckBtnFg: ok ? 'var(--color-on-accent)' : 'var(--color-neutral-400)',
      ckReward: '打卡 +20 积分',
      ckGo: () => { if (!ok) { this.note('还差一点', '睡眠、精神、身体各点一下就行'); return; } this.setState({ ck: { done: true, streak: next }, ckLater: false }); cheer(); this.ckT = [1500, 2000].map((t, i) => setTimeout(() => { try { navigator.vibrate && navigator.vibrate(i ? [20, 40, 20] : [80]); } catch (e) {} }, t)); const M = [7, 14, 30, 60, 100, 365].find(m => m > next) || next + 100, M0 = [0, 7, 14, 30, 60, 100, 365].filter(m => m <= next).pop(); this.award(20, '', { rocket: true, title: '打卡成功！', prev: ck.streak, num: `${next}`, unit: '天连续打卡', sub: tired ? 'AI 已按今天的状态调整：加重改成保持，组间多休息 30 秒。' : 'AI 已拿到今天的状态，按计划加重。', chip: '+20 积分', week: ['二', '三', '四', '五', '六', '日', '一'].map((l, i) => ({ l, today: i === 6 })), mile: { l: `再 ${M - next} 天解锁「${M} 天」徽章`, v: `${next} / ${M}`, pct: Math.round((next - M0) / (M - M0) * 100) } }); },
      ckLaterGo: () => { this.setState({ ckLater: true }); this.note('先不打卡', `今天不打卡，连续 ${ck.streak} 天会断`); },
      ckOpen: () => this.setState({ ckLater: false }),
      ckUndo: () => this.setState({ ck: { ...ck, done: false, streak: Math.max(0, ck.streak - 1) }, ckLater: false })
    };
  }
  celebrateEl() {
    const c = this.state.celebrate; if (!c) return null; if (c.rocket) return this.rocketEl(c);
    const h = React.createElement, cols = ['var(--color-accent)', 'var(--color-accent-300)', 'var(--color-accent-500)', 'var(--color-text)'];
    const parts = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, d = 78 + (i * 37 % 50); return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d), s: 5 + i % 4 * 2, c: cols[i % 4], d: (i % 5) * 0.04 }; });
    const rise = d => `dcRise .45s ${d}s both`;
    return h('div', { key: c.id, style: { position: 'absolute', inset: 0, zIndex: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-3)', padding: '0 var(--space-8)', background: 'color-mix(in srgb, var(--color-bg) 90%, transparent)', backdropFilter: 'blur(8px)', animation: 'dcFade .25s ease-out', textAlign: 'center' } },
      h('div', { style: { position: 'relative', width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
        ...[0, 1, 2].map(i => h('span', { key: 'b' + i, style: { position: 'absolute', inset: 40, borderRadius: '50%', border: '2px solid var(--color-accent)', opacity: 0, animation: `dcBurst 1.4s ${i * 0.22}s ease-out 2` } })),
        ...parts.map((p, i) => h('span', { key: 'p' + i, style: { position: 'absolute', left: '50%', top: '50%', width: p.s, height: p.s, margin: -p.s / 2, borderRadius: i % 3 ? '50%' : '2px', background: p.c, '--dx': p.x + 'px', '--dy': p.y + 'px', opacity: 0, animation: `dcFly 1.1s ${0.15 + p.d}s cubic-bezier(.2,.7,.3,1) forwards` } })),
        h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', animation: 'dcPop .7s cubic-bezier(.3,1.6,.5,1) both' } },
          h('svg', { width: 88, height: 88, viewBox: '0 0 256 256', style: { color: 'var(--color-accent)', filter: 'drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 60%, transparent))', animation: 'dcFlick 1.6s ease-in-out infinite' } }, h('path', { d: FIRE, fill: 'currentColor' })),
          h('span', { style: { marginTop: -4, fontSize: 44, fontWeight: 500, lineHeight: 1, fontVariantNumeric: 'tabular-nums' } }, c.num),
          h('span', { style: { fontSize: 12, color: 'var(--color-neutral-400)', marginTop: 4 } }, c.unit))),
      h('span', { style: { fontSize: 26, fontWeight: 500, letterSpacing: '-0.015em', animation: rise(0.25) } }, c.title),
      h('span', { style: { fontSize: 14, lineHeight: 1.6, color: 'var(--color-neutral-400)', animation: rise(0.35), textWrap: 'pretty' } }, c.sub),
      c.gain ? h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', animation: rise(0.5) } },
        h('span', { style: { padding: '6px 16px', borderRadius: 999, border: '1px solid var(--color-accent)', color: 'var(--color-accent-200)', fontSize: 17, fontWeight: 500, boxShadow: '0 0 24px color-mix(in srgb, var(--color-accent) 30%, transparent)' } }, `+${c.gain} 积分`)) : null,
      h('button', { onClick: () => this.setState({ celebrate: null }), style: { marginTop: 'var(--space-6)', width: '100%', height: 52, border: '1px solid var(--color-accent)', borderRadius: 'var(--radius-md)', background: 'transparent', color: 'var(--color-accent)', fontFamily: 'inherit', fontSize: 16, fontWeight: 500, cursor: 'pointer', animation: rise(0.65) } }, '继续'));
  }
  toastEl() {
    const t = this.state.toast; if (!t) return null; const h = React.createElement;
    return h('div', { key: t.id, style: { position: 'absolute', top: 112, left: '50%', zIndex: 7, display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 999, background: 'var(--color-surface)', boxShadow: '0 0 0 1px var(--color-accent), 0 0 28px color-mix(in srgb, var(--color-accent) 35%, transparent), var(--shadow-md)', whiteSpace: 'nowrap', animation: 'dcToast 1.9s ease-out forwards', pointerEvents: 'none' } },
      h('svg', { width: 16, height: 16, viewBox: '0 0 256 256', style: { color: 'var(--color-accent)', animation: 'dcPop .5s cubic-bezier(.3,1.6,.5,1) both' } }, h('path', { d: FIRE, fill: 'currentColor' })),
      h('span', { style: { fontSize: 15, fontWeight: 500, color: 'var(--color-accent-200)' } }, t.t),
      h('span', { style: { fontSize: 13, color: 'var(--color-neutral-300)' } }, t.l));
  }
  vGame() {
    const s = this.state, g = s.game, into = g.xp % 500, h = React.createElement, wkDone = s.wFin ? 1 : 0, wkGoal = s.sched.days.length;
    const d = this.plan(), done = s.wFin ? 1 : 0, setsDone = s.wSets.reduce((a, x) => a + x.length, 0), all = d.ex.reduce((a, e) => a + e.n, 0);
    const T = this.targets(), pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), steps = s.body.steps || 0;
    const cols = RING_COL.tri;
    const rs = [['训练', s.wFin ? 1 : setsDone / all, `${setsDone}/${all}`, '组'], ['蛋白质', pS / T.p, `${pS}/${T.p}`, 'g'], ['步数', steps / 8000, `${steps.toLocaleString()}/8k`, '']];
    const sd = [...s.sched.days].sort((a, b) => a - b), offs = [-6, -5, -4, -3, -2, -1].map(o => (TODAY_WD + o + 7) % 7), lastT = offs.map(w => sd.includes(w)).lastIndexOf(true);
    const wk = [-6, -5, -4, -3, -2, -1, 0].map((off, i) => {
      const wd = (TODAY_WD + off + 7) % 7, ti = sd.indexOf(wd), train = ti >= 0, tag = train ? s.plan[ti % s.plan.length].day : '休';
      const st = i === 6 ? (s.wFin ? 'done' : 'today') : !train ? 'done' : g.sim === 3 || (g.sim === 1 && i === lastT) ? 'miss' : 'done';
      const S = { done: train ? ['var(--color-accent-900)', 'var(--color-accent)', 'var(--color-accent-200)', tag] : ['var(--color-neutral-800)', 'var(--color-neutral-600)', 'var(--color-neutral-300)', '休'], frozen: ['var(--color-neutral-800)', 'var(--color-neutral-400)', 'var(--color-neutral-300)', '冻'], miss: ['transparent', 'var(--color-neutral-700)', 'var(--color-neutral-500)', tag], today: ['transparent', 'var(--color-accent)', 'var(--color-accent-300)', tag] }[st];
      return { l: WD[wd].slice(1), bg: S[0], bd: S[1], fg: S[2], mark: S[3], sub: st === 'done' ? '✓' : st === 'today' ? '今天' : '' };
    });
    const lw = lastT >= 0 ? offs[lastT] : null, lTag = lw != null ? s.plan[sd.indexOf(lw) % s.plan.length].day : '', off = () => this.setGame({ sim: 0 });
    const ban = g.sim === 1 ? [`${WD[lw]}的${lTag}日没练`, '没关系，这周找一天补上就行。记录和积分都不受影响。', [['知道了', off]]]
      : g.sim === 2 ? ['最近两周有 3 次训练没完成', '身体可能需要恢复。建议这周做减量周：重量降到 60%，动作做标准，下周再回到原计划。', [['这周做减量', () => this.applyAdj(0.6, '减量周')], ['先不用', off]]]
      : g.sim === 3 ? ['欢迎回来', '离上次训练 14 天，之前的数据都还在。建议先用回归计划：重量降到 75%，两周内逐步回到原来的水平。', [['用回归计划', () => this.applyAdj(0.75, '回归计划')], ['按原计划练', off]]]
      : g.sim === 4 ? (() => { const P = this.plan(), left = P.ex.reduce((a, e, i) => a + Math.max(0, e.n - (this.state.wSets[i] || []).length), 0); return [`昨天的${P.day}日还差 ${left} 组没做完`, '可以接着把剩下的练完；也可以算作完成，今天按计划练下一天。', [['接着练完', () => { off(); this.go('train', 'home'); }], ['算作完成，练下一天', () => { off(); this.setState(st => ({ dayIdx: (st.dayIdx + 1) % st.plan.length, wSets: Array.from({ length: 12 }, () => []), wEx: 0, wFin: false })); }]]]; })()
      : g.adj < 1 ? [`${g.adjWhy}进行中`, `今天的建议重量是平时的 ${Math.round(g.adj * 100)}%。`, [['恢复正常重量', () => this.setGame({ adj: 1, adjWhy: '' })]]]
      : g.paused ? ['休息周', '本周不算断签，也不会发提醒。结束后第一次训练重量先降 20%。', [['结束休息周', () => this.setGame({ paused: false, adj: 0.8, adjWhy: '休息周后回归' })]]] : null;
    const sq = 50, bw = s.profile.weight || 65;
    return {
      gStreak: `${wkDone}/${wkGoal}`, gStreakUnit: '本周训练', gStreakSub: g.paused ? '休息周 · 本周不计入连续记录' : `连续 ${g.weeks} 周按计划完成 · 最长 ${g.best} 周`,
      gFlame: h('svg', { width: 40, height: 40, viewBox: '0 0 256 256', style: { flex: 'none', color: s.wFin ? 'var(--color-accent)' : 'var(--color-accent-600)', filter: s.wFin ? 'drop-shadow(0 0 12px color-mix(in srgb, var(--color-accent) 55%, transparent))' : 'none', animation: s.wFin ? 'dcFlick 1.6s ease-in-out infinite' : 'none', transition: 'color .4s' } }, h('path', { d: FIRE, fill: 'currentColor' })),
      gLvl: `Lv.${Math.floor(g.xp / 500) + 1}`, gXp: `${into} / 500 积分`, gXpPct: s.rIn ? Math.round(into / 5) : 0, gTotal: `累计 ${g.xp.toLocaleString()} 积分`,
      gRulesTxt: g.rules ? '收起规则' : '积分怎么算 ›', gRulesToggle: () => this.setGame({ rules: !g.rules }), gRulesOn: !!g.rules, gRules: RULES.map(([l, v]) => ({ l, v })),
      gMile: '下一个里程碑 · 深蹲 = 1× 体重', gMileV: `${sq} / ${f1(bw)} kg`, gMilePct: s.rIn ? Math.min(100, Math.round(sq / bw * 100)) : 0,
      gWeek: wk, gBanOn: !!ban, gBanT: ban ? ban[0] : '', gBanB: ban ? ban[1] : '', gBanBtns: ban ? ban[2].map(([l, on], i) => ({ l, on, bd: i ? 'var(--color-divider)' : 'var(--color-accent)', fg: i ? 'var(--color-neutral-300)' : 'var(--color-accent)' })) : [],
      painChips: PAIN.map(([k]) => ({ l: k, on: () => this.togglePain(k), bd: g.pain.includes(k) ? 'var(--color-accent)' : 'var(--color-divider)', fg: g.pain.includes(k) ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' })),
      painOn: g.pain.length > 0, painTxt: (() => { const lv = g.painLvl || 0, hit = [...new Set(this.plan().ex.map(e => e.name).filter(n => this.painOf(n)))]; if (lv === 2) return '今天的训练已全部暂停。'; return `已标记${g.pain.join('、')}${['酸胀', '明显疼痛'][lv]}。${hit.length ? '今天暂停：' + hit.join('、') + '。' : '今天的动作不受影响。'}${lv ? '休息 48 小时没有好转，请去医院骨科或运动医学科检查。' : '训练后 1–3 天的酸胀通常会自己消退；超过一周或加重，请去医院检查。'}`; })(),
      painLv: ['酸胀', '明显疼痛', '剧痛 · 麻木 · 肿胀'].map((l, i) => { const on = (g.painLvl || 0) === i; return { l, on: () => this.setGame({ painLvl: i }), bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' }; }),
      painRed: g.pain.length > 0 && g.painLvl === 2,
      toggleRemind: () => this.setGame({ remind: !g.remind }), togglePaused: () => this.setGame(g.paused ? { paused: false, adj: 1 - (g.pDrop ?? 20) / 100, adjWhy: '休息后回归' } : { paused: true }),
      ...(() => {
        const ch = on => ({ bd: on ? 'var(--color-accent)' : 'var(--color-divider)', bg: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-300)' });
        const fri = Math.max(0, WD.indexOf('周五')), rd = g.rDay ?? fri, rt = g.rTime || '20:00', pl = g.pLen ?? 7, pdp = g.pDrop ?? 20;
        const end = new Date(2026, 9, 14 + pl - 1), endT = `${end.getMonth() + 1}月${end.getDate()}日`;
        const plL = pl % 7 ? `${pl} 天` : `${pl / 7} 周`;
        return {
          remindOn: !!g.remind,
          remindSub: g.remind ? `每${WD[rd]} ${rt} 检查，还没练够 ${s.sched.days.length} 次就提醒一次` : '已关闭',
          remDays: WD.map((l, k) => ({ l: l.slice(1), go: () => this.setGame({ rDay: k }), ...ch(k === rd) })),
          remTimes: ['08:00', '12:00', '18:00', '20:00', '21:30'].map(t => ({ l: t, go: () => this.setGame({ rTime: t }), ...ch(t === rt) })),
          pausedSub: g.paused ? `休息中，到 ${endT} 结束 · 不算断签，不发提醒` : `出差、生病、太累时用 · 休息 ${plL}，回来${pdp ? `重量先降 ${pdp}%` : '按原重量练'}`,
          pLens: [3, 5, 7, 14, 21].map(n => ({ l: n % 7 ? `${n} 天` : `${n / 7} 周`, go: () => this.setGame({ pLen: n }), ...ch(n === pl) })),
          pDrops: [0, 10, 20, 30].map(n => ({ l: n ? `重量降 ${n}%` : '不降', go: () => this.setGame({ pDrop: n }), ...ch(n === pdp) }))
        };
      })(),
      remTrainToggle: () => this.setGame({ tRem: !g.tRem }), remTrainT: g.tRem ? '开' : '关', remTrainFg: g.tRem ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', remTimeTxt: g.tTime,
      remTrainSub: g.tRem ? `训练日 ${g.tTime} 推送「今天${this.plan().day}日，${g.tTime}」` : '已关闭', remTime: () => { const TT = ['07:00', '12:00', '18:00', '19:00', '20:00', '21:00'], i = TT.indexOf(g.tTime); this.setGame({ tTime: TT[(i + 1) % TT.length] }); },
      remindFg: g.remind ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', remindT: g.remind ? '开' : '关', pausedFg: g.paused ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', pausedT: g.paused ? '开' : '关',
      rings: rs.map(([l, p, v, u], i) => { const r = 54 - i * 13, C = 2 * Math.PI * r; return { l, v, u, r, c: C.toFixed(1), off: (s.rIn ? C * (1 - Math.min(1, p)) : C).toFixed(1), col: cols[i], track: `color-mix(in srgb, ${cols[i]} 16%, transparent)`, pct: `${Math.round(Math.min(1, p) * 100)}%` }; }),
      ringsDone: rs.filter(r => r[1] >= 1).length
    };
  }
  vSheets() {
    const s = this.state, x = s.exSheet, b = s.bfSheet, ss = s.sessSheet, p = s.profile, sel = on => ({ bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-400)' });
    const out = { exOn: !!x, bfOn: !!b, sessOn: !!ss, sheetClose: () => this.setState({ exSheet: null, bfSheet: null, sessSheet: null }) };
    if (x) Object.assign(out, {
      exTitle: x.mode === 'add' ? '添加动作' : '调整动作', exName: x.name, exOnName: ev => this.setState({ exSheet: { ...x, name: ev.target.value } }),
      exLibOn: x.mode === 'add', exLib: LIB.filter(n => !this.plan().ex.some(e => e.name === n)).map(n => ({ n, ...sel(x.name === n), pick: () => this.setState({ exSheet: { ...x, name: n } }) })),
      exRanges: RANGES.map(([l, , , big], i) => ({ l: `${l} 下`, sub: big ? '大动作' : '小动作', ...sel(x.rg === i), pick: () => this.setState({ exSheet: { ...x, rg: i } }) })),
      exN: x.n, exNMinus: () => this.setState({ exSheet: { ...x, n: Math.max(1, x.n - 1) } }), exNPlus: () => this.setState({ exSheet: { ...x, n: Math.min(8, x.n + 1) } }),
      exSave: this.exSave, exSaveTxt: x.mode === 'add' ? '加到今天' : '保存', exEditOn: x.mode === 'edit' && this.plan().ex.length > 1, exDel: this.exDel,
      exUp: () => this.exMove(-1), exDown: () => this.exMove(1)
    });
    if (b) {
      const by = s.body, navy = navyBF(p.sex, p.height, by.neck, by.waist, by.hip), bmi = bmiBF(p.sex, p.height, p.weight, p.age), r = b.m === 'navy' ? navy : bmi;
      const fld = (g, k, l, u) => ({ l, u, v: s[g][k] == null ? '—' : f1(s[g][k]), fg: s[g][k] == null ? 'var(--color-neutral-500)' : 'var(--color-text)', open: () => this.openPad(g + '.' + k, l, u, s[g][k], 1) });
      const lim = p.sex === '男' ? [10, 20, 25] : [18, 28, 33], cat = r == null ? '' : r < lim[0] ? '偏低' : r < lim[1] ? '健康范围' : r < lim[2] ? '偏高' : '过高';
      Object.assign(out, {
        bfModes: [['navy', '软尺围度法'], ['bmi', 'BMI 估算']].map(([k, l]) => ({ l, ...sel(b.m === k), pick: () => this.setState({ bfSheet: { m: k } }) })),
        bfFields: b.m === 'navy' ? [fld('profile', 'height', '身高', 'cm'), fld('body', 'neck', '颈围', 'cm'), fld('body', 'waist', '腰围', 'cm'), ...(p.sex === '女' ? [fld('body', 'hip', '臀围', 'cm')] : [])] : [fld('profile', 'height', '身高', 'cm'), fld('profile', 'weight', '体重', 'kg'), fld('profile', 'age', '年龄', '岁')],
        bfHow: b.m === 'navy' ? `美国海军公式，只要一根软尺。颈围量喉结下方，腰围量肚脐一圈${p.sex === '女' ? '，臀围量最宽处' : ''}。误差约 ±3%。` : 'Deurenberg 公式：按 BMI、年龄、性别推算，不用任何工具。肌肉量大的人会算高，误差约 ±5%。',
        bfRes: r == null ? '—' : f1(r), bfCat: r == null ? (b.m === 'navy' ? '填好颈围和腰围后自动算' : '') : `${p.sex}性 · ${cat}`, bfCanUse: r != null, bfUse: () => r != null && this.bfUse(r),
        bfManual: () => { this.setState({ bfSheet: null }); this.openPad('body.bf', '体脂率', '%', by.bf, 1); }
      });
    }
    if (ss) Object.assign(out, {
      sessDays: ['10/11 周日', '10/8 周四', '10/7 周三', '10/6 周二', '10/3 周六'].map(d => ({ l: d, ...sel(ss.d === d), pick: () => this.setState({ sessSheet: { ...ss, d } }) })),
      sessTypes: s.plan.map((d, i) => ({ l: d.day, ...sel(ss.t === i), pick: () => this.setState({ sessSheet: { ...ss, t: i } }) })),
      sessPrev: s.plan[ss.t].ex.map(e => e.name).join('、'), sessAdd: this.sessAdd
    });
    return out;
  }
  vOnboard(T) {
    const s = this.state, st = s.obStep, p = s.profile;
    const selB = on => on ? 'var(--color-accent)' : 'var(--color-divider)';
    return {
      ob0: st === 0, ob1: st === 1, ob2: st === 2, obKicker: `${st + 1} / 3`,
      obGoals: GOALS.map(([k, l, d]) => ({ l, d, bd: selB(p.goal === k), fg: p.goal === k ? 'var(--color-accent-200)' : 'var(--color-text)', pick: () => this.setState({ profile: { ...p, goal: k } }) })),
      obSex: ['男', '女'].map(x => ({ l: x, bd: selB(p.sex === x), fg: p.sex === x ? 'var(--color-accent-200)' : 'var(--color-text)', pick: () => this.setState({ profile: { ...p, sex: x } }) })),
      obFields: Object.entries(PROF_F).map(([k, [l, u, d]]) => ({ l, u, v: p[k] == null ? '—' : f1(p[k]), open: () => this.openPad('profile.' + k, l, u, p[k], d) })),
      obTarget: `每天蛋白质 ${T.p} g · 热量约 ${T.kcal.toLocaleString()} kcal`,
      obTargetWhy: `蛋白质 = 体重的斤数（${f1(p.weight * 2)} 斤）；热量按「${T.g[1]}」${T.g[3] > 0 ? '小幅盈余' : T.g[3] < 0 ? '适度缺口' : '持平'}`,
      obPlan: this.schedRows().map(r => ({ day: r.day, sub: r.sub, ex: r.exShort })),
      obModes: [['rec', '用推荐安排', '隔一天练一次 · 周一、三、五'], ['custom', '自己选哪几天', '选好的日子按 推 → 拉 → 腿 轮换']].map(([k, l, d]) => ({ l, d, tag: k === 'rec' ? '推荐' : '', bd: s.sched.mode === k ? 'var(--color-accent)' : 'var(--color-divider)', fg: s.sched.mode === k ? 'var(--color-accent-200)' : 'var(--color-text)', pick: k === 'rec' ? this.useRec : () => this.setState({ sched: { ...s.sched, mode: 'custom' } }) })).filter((_, i) => i === (s.sched.mode === 'custom' ? 1 : 0)),
      obAltTxt: s.sched.mode === 'custom' ? '改回推荐安排' : '想自己选哪几天练？', obAlt: s.sched.mode === 'custom' ? this.useRec : () => this.setState({ sched: { ...s.sched, mode: 'custom' } }),
      obCustom: s.sched.mode === 'custom', obDays: this.dayChips(), obDaysTxt: `每周 ${s.sched.days.length} 练`,
      obPrev: () => this.setState({ obStep: Math.max(0, st - 1) }), obHasPrev: st > 0,
      obNext: () => st < 2 ? this.setState({ obStep: st + 1 }) : this.setState({ onboarded: true, screen: 'home', back: null }),
      obBtn: st < 2 ? '下一步' : '开始记录'
    };
  }
  vHome(T) {
    const s = this.state, d = this.plan(), done = s.wSets.reduce((a, x) => a + x.length, 0), all = d.ex.reduce((a, e) => a + e.n, 0), info = dayCalc(s.sched.days, s.plan.length);
    const pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), kS = s.meals.reduce((a, m) => a + (m.kcal || 0), 0);
    const tile = (k) => { const [l, u, dec] = BODY_F[k], val = s.body[k]; return { l, u: val == null ? '' : u, v: val == null ? '记录' : (k === 'steps' ? val.toLocaleString() : f1(val)), fg: val == null ? 'var(--color-neutral-500)' : 'var(--color-text)', open: k === 'bf' ? () => this.setState({ bfSheet: { m: 'navy' } }) : () => this.openPad('body.' + k, l, u, val, dec) }; };
    const tog = (k, l, sub) => ({ l, sub, on: s.supp[k], fg: s.supp[k] ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', bd: s.supp[k] ? 'var(--color-accent)' : 'var(--color-divider)', t: s.supp[k] ? '已吃' : '没吃', flip: () => this.setState({ supp: { ...s.supp, [k]: !s.supp[k] } }) });
    return {
      hDate: (() => { const d = new Date(); return `${d.getMonth() + 1}月${d.getDate()}日 ${'周日 周一 周二 周三 周四 周五 周六'.split(' ')[d.getDay()]}`; })(), hTitle: info.rest ? `今天休息 · 下次${WD[info.next]}练${d.day}` : `今天练${d.day}`, hSub: `${d.sub} · ${d.ex.length} 个动作 · ${all} 组`,
      hStatus: s.wFin ? '已完成' : done ? `进行中 ${done}/${all} 组` : '未开始', hStatusFg: s.wFin ? 'var(--color-accent-300)' : 'var(--color-neutral-500)',
      hBtn: s.wFin ? '查看今天的训练' : done ? '继续训练' : info.rest ? `今天也想练 · 提前练${d.day}` : '开始训练', hStart: () => this.go('train', 'home'),
      hTip: '上次拉日：硬拉 60 kg 三组都做满 6 下，下次加到 62.5 kg；引体向上停在 5 下，下次每组争取 6 下。',
      hP: `${pS}`, hPT: `/ ${T.p} g 蛋白质`, hPPct: Math.min(100, Math.round(pS / T.p * 100)), hK: `${kS.toLocaleString()} / ${T.kcal.toLocaleString()} kcal`,
      hPLeft: pS >= T.p ? '今天蛋白质够了' : `还差 ${T.p - pS} g，约等于鸡胸肉 ${Math.round((T.p - pS) / 23 * 100 / 10) * 10} g`,
      hMeals: s.meals.length ? s.meals.map(m => m.slot).filter((x, i, a) => a.indexOf(x) === i).join(' · ') + ' 已记' : '还没记',
      hDiet: () => this.go('diet', 'home'),
      hDaily: ['weight', 'steps', 'sleep', 'cardio'].map(tile), hWeekly: ['bf', 'waist', 'chest', 'arm'].map(tile),
      hSupp: [tog('whey', '蛋白粉', '1 勺 ≈ 24 g 蛋白质'), tog('creatine', '肌酸', '5 g')],
      hPhoto: (s.supp.photo ? '本周已拍' : '本周还没拍') + ` · 共 ${PH_HIST.length} 张`, hPhotoBtn: s.supp.photo ? '再拍' : '拍照',
      hPhotoTap: () => this.setState({ supp: { ...s.supp, photo: true } })
    };
  }
  vTrain() {
    const s = this.state, ex = this.plan().ex, c = this.wCur(), e = c.e, all = c.sets.length >= this.nOf(e), last = s.wEx === ex.length - 1, pz = this.painOf(e.name);
    let rest = { on: false, txt: '', pct: 0, fg: '' };
    if (s.wRest) { const rem = Math.max(0, Math.ceil((s.wRest.end - s.now) / 1000)); rest = { on: true, txt: rem ? `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}` : '可以开始了', pct: Math.round(rem / s.wRest.total * 1000) / 10, fg: rem ? 'var(--color-text)' : 'var(--color-accent-300)' }; }
    const diff = (x, i) => { const [lw, lr] = e.last; if (x.w > lw) return `+${f1(x.w - lw)} kg`; if (lr[i] == null || x.w < lw) return ''; return x.r > lr[i] ? `+${x.r - lr[i]} 下` : x.r === lr[i] ? '持平' : ''; };
    const wl = w => w ? f1(w) : '自重';
    const vol = s.wSets.reduce((t, r) => t + r.reduce((u, x) => u + x.w * x.r, 0), 0), cnt = s.wSets.reduce((t, r) => t + r.length, 0);
    return {
      wFin: s.wFin, wLive: !s.wFin,
      wTabs: ex.map((x, i) => { const n = s.wSets[i].length, on = i === s.wEx, d = n >= x.n; return { name: x.name, cnt: this.painOf(x.name) ? '暂停' : `${reqOf(x) ? '必练' : '选练'} · ${d ? '✓ ' : ''}${n}/${x.n}`, fg: on ? 'var(--color-text)' : 'var(--color-neutral-500)', cntFg: d ? 'var(--color-accent-300)' : reqOf(x) ? 'var(--color-neutral-400)' : 'var(--color-neutral-600)', bar: on ? 'var(--color-accent)' : 'transparent', go: () => this.setState({ wEx: i, wW: null, wR: null, wFin: false }) }; }),
      wKicker: `第 ${s.wEx + 1} / ${ex.length} 个 · ${reqOf(e) ? '必练' : '选练'} · ${e.lo}–${e.hi} 下 × ${e.n} 组`, wName: e.name,
      wProg: (() => { const dn = ex.filter((x, i) => s.wSets[i].length >= x.n).length, rq = ex.filter((x, i) => reqOf(x) && !this.painOf(x.name) && s.wSets[i].length < x.n).length; return `${dn} / ${ex.length} 个动作做完 · ${rq ? `必练还剩 ${rq} 个` : '必练都做完了'}`; })(),
      wTipOn: s.tipFor === e.name, wTipBtn: s.tipFor === e.name ? '收起动作要点' : '动作要点 ›', wTipToggle: () => this.setState({ tipFor: s.tipFor === e.name ? null : e.name }), wTipSlot: 'tip-' + e.name, wTips: (TIPS[e.name] || TIPS_DEF).map((t, i) => ({ n: i + 1, t })),
      wLastTxt: s.coldN === 0 ? '第一次做，还没有记录' : e.last[1].length ? `${wl(e.last[0])}${e.last[0] ? ' kg' : ''} × ${e.last[1].join(' · ')}` : '新动作，还没有记录',
      wAddEx: () => this.exOpen('add'), wEditEx: () => this.exOpen('edit'), wTgtTxt: `${wl(c.t.w)}${c.t.w ? ' kg' : ''} × ${c.t.r}`, wWhy: c.t.why,
      wWhyK: c.t.first ? '第一次 · 起始重量怎么定' : (s.rej || {})[e.name] ? '已按上次练 · 没采纳建议' : '为什么这样定', wRejOn: !c.t.first && (!!(s.rej || {})[e.name] || (e.last[1].length > 0 && (c.t.w !== e.last[0] || c.t.r !== Math.min(...e.last[1])))), wRejTxt: (s.rej || {})[e.name] ? '恢复建议' : '不采纳，按上次', wLastBtn: (s.rej || {})[e.name] ? '恢复建议' : '按上次',
      wSwap: this.swOpen,
      ...(() => { const lw = e.last[0], dw = c.t.w - lw, on = !c.t.first && e.last[1].length > 0 && !!lw && Math.abs(dw) > 0.01; return { wDeltaOn: on, wDelta: on ? `比上次${dw > 0 ? '加' : '减'} ${f1(Math.abs(dw))} kg · ${s.game.adj < 1 ? s.game.adjWhy + '，先找回状态' : dw > 0 ? '上次每组都做满了' : '上次没做满，先把次数做稳'}` : '' }; })(),
      wRej: () => this.setState(st => ({ rej: { ...(st.rej || {}), [e.name]: !(st.rej || {})[e.name] }, wW: null, wR: null })),
      wRows: c.sets.map((x, i) => ({ no: i + 1, v: `${wl(x.w)}${x.w ? ' kg' : ''} × ${x.r}`, diff: diff(x, i), f: x.f || '', del: () => { this.armUndo(`已删除第 ${i + 1} 组 · ${wl(x.w)}${x.w ? ' kg' : ''} × ${x.r}`, false); this.setState(st => ({ wSets: st.wSets.map((r, k) => k === st.wEx ? r.filter((_, j) => j !== i) : r) })); } })),
      wRestOn: rest.on, wRestTxt: rest.txt, wRestPct: rest.pct, wRestFg: rest.fg, wSkip: () => this.setState({ wRest: null }),
      wSetLabel: all ? `${this.nOf(e)} 组已完成` : `第 ${c.sets.length + 1} 组`, wSetHint: c.sets.length ? '沿用上一组' : '按今天目标',
      wFeelOn: !!s.feelOpen, wFeelBtn: `感受：${['感觉轻松', '刚刚好', '做到力竭'][s.wFeel ?? 1]} ${s.feelOpen ? '▴' : '▾'}`, wFeelToggle: () => this.setState({ feelOpen: !s.feelOpen }),
      wMenuOn: !!s.wMenu, wMenuBg: s.wMenu ? 'color-mix(in srgb, var(--color-text) 8%, transparent)' : 'transparent', wMenuToggle: () => this.setState({ wMenu: !s.wMenu }), wMenuClose: () => this.setState({ wMenu: false }), wNever: false,
      wMenu: [['动作要点和示意图', '', () => this.setState({ tipFor: e.name })], ['换一个动作', '器械被占时', this.swOpen], ['调整组数和次数', `${e.lo}–${e.hi} 下 × ${e.n} 组`, () => this.exOpen('edit')], ['加一个动作', '', () => this.exOpen('add')], ['常见说法', '组、次、力竭…', () => this.setState({ glOn: true })]].map(([l, sub, on]) => ({ l, sub, on })),
      wRange: `${reqOf(e) ? '必练' : '选练'} · ${e.lo}–${e.hi} 下 × ${e.n} 组`, wWhyOn: s.whyFor === e.name, wWhyBtn: s.whyFor === e.name ? '收起' : '为什么这样定？', wWhyToggle: () => this.setState({ whyFor: s.whyFor === e.name ? null : e.name }),
      wW: f1(c.w), wWUnit: e.last[0] || c.w ? '重量 · kg' : '负重 · kg（0 = 自重）', wR: c.r,
      wWMinus: () => this.wAdj('w', -1), wWPlus: () => this.wAdj('w', 1), wRMinus: () => this.wAdj('r', -1), wRPlus: () => this.wAdj('r', 1),
      wPadW: () => this.openPad('w.w', '重量', 'kg', c.w, 1), wPadR: () => this.openPad('w.r', '次数', '下', c.r, 0),
      wPrimary: all || pz ? (last ? '完成训练' : `${pz ? '跳过，' : ''}下一个：${ex[s.wEx + 1].name}`) : `完成第 ${c.sets.length + 1} 组`,
      wOnPrimary: all || pz ? (last ? this.wFinish : () => this.setState({ wEx: s.wEx + 1, wW: null, wR: null })) : this.wDone,
      wPaused: !!pz, wNotPaused: !pz, wPauseTxt: pz && s.game.painLvl === 2 ? '你标记了剧痛或麻木，今天的训练全部暂停。请先就医，确认没有问题后再练。' : pz ? `你标记了${pz}不适，这个动作今天暂停。可以在首页取消标记。疼痛持续或加重请就医。` : '',
      wExtra: all, wOnExtra: this.wDone,
      wSum: `${cnt} 组 · 容量 ${Math.round(vol).toLocaleString()} kg`,
      wNext: ex.map((x, i) => { const st = (s.nxDec || {})[x.name], set = v => this.setState(z => ({ nxDec: { ...(z.nxDec || {}), [x.name]: v }, rej: { ...(z.rej || {}), [x.name]: v === 'no' } })); return { name: x.name, did: s.wSets[i].map(y => `${wl(y.w)}×${y.r}`).join(' · ') || (reqOf(x) ? '未做' : '选练 · 今天跳过'), nx: this.next(x, s.wSets[i]), canDec: s.wSets[i].length > 0 && !st, done: !!st, stTxt: st === 'ok' ? '已采纳 · 下次训练自动预填' : '下次按这次的重量练，不加重', stFg: st === 'ok' ? 'var(--color-accent-300)' : 'var(--color-neutral-400)', ok: () => set('ok'), no: () => set('no'), undo: () => this.setState(z => { const d = { ...(z.nxDec || {}) }; delete d[x.name]; return { nxDec: d }; }) }; }),
      wAsk: this.wAsk, wAIBusy: s.wAIBusy, wAIOn: !!s.wAI, wAI: s.wAI, wAskTxt: s.wAIBusy ? 'AI 分析中…' : s.wAI ? '重新点评' : 'AI 点评这次训练',
      wHome: () => this.go('home')
    };
  }
  vDiet(T) {
    const s = this.state, pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), kS = s.meals.reduce((a, m) => a + (m.kcal || 0), 0);
    return {
      dP: `${pS}`, dPT: `/ ${T.p} g`, dK: `${kS.toLocaleString()}`, dKT: `/ ${T.kcal.toLocaleString()} kcal`, dPPct: Math.min(100, Math.round(pS / T.p * 100)), dKPct: Math.min(100, Math.round(kS / T.kcal * 100)),
      dSlots: ['早餐', '午餐', '晚餐', '加餐'].map(x => ({ l: x, bd: s.mealSlot === x ? 'var(--color-accent)' : 'transparent', fg: s.mealSlot === x ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ mealSlot: x }) })),
      dText: s.mealText, dOnText: ev => this.setState({ mealText: ev.target.value }), dKey: ev => { if (ev.key === 'Enter') this.mealAdd(); },
      dAdd: this.mealAdd, dBtn: s.mealBusy ? '估算中…' : '记下',
      dQuick: ['鸡蛋两个', '牛奶一杯', '蛋白粉一勺', '鸡胸肉150克', '米饭一碗'].map(t => ({ t, on: () => this.setState(st => ({ mealText: (st.mealText ? st.mealText + ' ' : '') + t })) })),
      dMeals: [...s.meals].reverse().map(m => ({ slot: m.slot, text: m.text, p: m.p == null ? '…' : `${m.p} g`, k: m.kcal == null ? '' : `${m.kcal} kcal`, by: m.by, del: () => this.setState(st => ({ meals: st.meals.filter(x => x.id !== m.id) })) })),
      recOn: !!(s.recs && s.recs.length), recBy: s.recBy, recBtn: s.recBusy ? '正在想…' : s.recs ? '换一批' : `AI 推荐${s.mealSlot}吃什么`, recGo: this.recGo,
      recSub: `还差蛋白质 ${Math.max(0, T.p - pS)} g · 热量 ${Math.max(0, T.kcal - kS).toLocaleString()} kcal`,
      recList: (s.recs || []).map(r => ({ n: r[0], p: `${r[1]} g`, k: `${r[2]} kcal`, why: r[3], add: () => this.recAdd(r) })),
      dHint: this.aiOk() ? '写吃了什么，AI 估算蛋白质和热量。' : '写吃了什么。还没配置 AI，先用本地食物表粗估，配置后更准。'
    };
  }
  vHistory() {
    const s = this.state, has = !!HIST[s.hEx], data = HIST[s.hEx] || HIST['平板卧推'], W = 354, H = 140, P = 16;
    const line = (vals) => { const mn = Math.min(...vals), mx = Math.max(...vals), sp = (mx - mn) || 1; return vals.map((v, i) => ({ x: Math.round(P + i * (W - 2 * P) / (vals.length - 1)), y: Math.round(P + (1 - (v - mn) / sp) * (H - 2 * P)) })); };
    const pts = line(data.map(d => d[1] + d[2] * 0.01));
    const bpts = line(BW), first = data[0], lastD = data[data.length - 1];
    return {
      hxChips: s.hxTracked.map(k => ({ l: k, bd: s.hEx === k ? 'var(--color-accent)' : 'var(--color-divider)', fg: s.hEx === k ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ hEx: k, hxSel: null }), del: () => this.trackDel(k) })),
      hxCurve: has && s.hxTracked.includes(s.hEx), hxNoCurve: !(has && s.hxTracked.includes(s.hEx)),
      hxNoTxt: s.hxTracked.length ? `${s.hEx} 还不够 2 次记录，练两次后出曲线` : '没有跟踪的动作，点「编辑」添加',
      hxEdit: s.hxEdit, hxNotEdit: !s.hxEdit, hxEditTxt: s.hxEdit ? '完成' : '编辑', hxToggleEdit: () => this.setState({ hxEdit: !s.hxEdit }),
      hxAddable: [...new Set(s.plan.flatMap(d => d.ex.map(e => e.name)))].filter(n => !s.hxTracked.includes(n)).map(n => ({ n, add: () => this.trackAdd(n) })),
      hxSessList: (s.hxAll || s.hxEdit ? s.sess : s.sess.slice(0, 3)).map(x => { const open = !!s.hxOpen[x.id]; return { d: x.d, t: x.t, m: `${x.ex.length} 个动作${x.vol ? ` · 容量 ${x.vol.toLocaleString()} kg` : ' · 补录'}`, open, chev: open ? 'rotate(90deg)' : 'none', toggle: () => this.sessToggle(x.id), del: () => this.sessDel(x.id), ex: x.ex.map(([n, v], k) => ({ n, v, del: () => this.sessExDel(x.id, k) })) }; }),
      hxMoreOn: !s.hxEdit && s.sess.length > 3, hxMoreTxt: s.hxAll ? '收起' : `展开全部 ${s.sess.length} 次`, hxMore: () => this.setState({ hxAll: !s.hxAll }),
      hxDash: s.rIn ? 0 : 1, hxDotOp: s.rIn ? 1 : 0,
      hxSessAdd: () => this.setState({ sessSheet: { d: '10/11 周日', t: 0 } }), hxSessCnt: `${s.sess.length} 次`,
      hxNow: `${f1(lastD[1])} kg × ${lastD[2]}`, hxGain: `6 周 +${f1(lastD[1] - first[1])} kg`,
      hxPts: pts.map(p => p.x + ',' + p.y).join(' '), hxDots: pts.map((p, i) => ({ x: p.x, y: p.y, lb: f1(data[i][1]), ly: p.y - 8, d: data[i][0] })),
      hxW: W, hxH: H, hxView: `0 0 ${W} ${H}`,
      bwPts: bpts.map(p => p.x + ',' + p.y).join(' '), bwNow: `${f1(BW[BW.length - 1])} kg`, bwGain: `14 天 ${f1(BW[BW.length - 1] - BW[0])} kg`
    };
  }
  vNew() {
    const s = this.state, sel = on => ({ bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-text)', bg: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent' });
    const wg = this.waterGoal().g, wv = s.body.water || 0;
    const c = this.wCur(), e = c.e, pz = this.painOf(e.name), wuKey = `${s.dayIdx}-${s.wEx}`, wuT = s.wu[wuKey] || [];
    const wuL = []; if (e.big && c.t.w >= 30 && !c.sets.length && !pz) [[20, 10, '空杆'], [r25(c.t.w * .5), 5], [r25(c.t.w * .7), 3], [r25(c.t.w * .85), 1]].forEach(x => { if (x[0] < c.t.w && (!wuL.length || x[0] > wuL[wuL.length - 1][0])) wuL.push(x); });
    const bw = s.profile.weight || 65, alts = SWAP[e.name] || [['同部位器械版本', 1]];
    const out = {
      isPR: s.screen === 'pr', isPhoto: s.screen === 'photo',
      sheetClose: () => this.setState({ exSheet: null, bfSheet: null, sessSheet: null, swSheet: null, cySheet: false, wkSheet: false, painSheet: false, mealSheet: false, goalSheet: false }),
      obBars: [0, 1, 2].map(i => ({ bg: i <= s.obStep ? 'var(--color-accent)' : 'var(--color-neutral-800)', sh: i <= s.obStep ? '0 0 8px color-mix(in srgb, var(--color-accent) 50%, transparent)' : 'none' })),
      obNext: () => s.obStep < 2 ? this.setState({ obStep: s.obStep + 1 }) : this.setState({ onboarded: true, screen: 'home', back: null, rIn: false, celebrate: { id: Date.now(), title: '准备好了', num: 'Day 1', unit: '第一天', sub: `${this.targets().g[1]} · 每周 ${s.sched.days.length} 练。目标和计划都可以在「我的」里随时改。` } }, () => setTimeout(() => this.setState({ rIn: true }), 120)),
      ...(s.exSheet && s.exSheet.di != null ? (() => { const x = s.exSheet, P0 = s.plan[x.di]; return { exTitle: x.mode === 'add' ? `给${P0.day}日加动作` : `调整 · ${P0.day}日`, exLibOn: x.mode === 'add', exEditOn: x.mode === 'edit' && P0.ex.length > 1, exSaveTxt: x.mode === 'add' ? '添加' : '保存',
        exLib: LIB.filter(n => !P0.ex.some(e => e.name === n)).map(n => ({ n, bd: x.name === n ? 'var(--color-accent)' : 'var(--color-divider)', fg: x.name === n ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ exSheet: { ...x, name: n } }) })) }; })() : {}),
      hExOn: !!s.hExOpen, hExTxt: s.hExOpen ? '收起' : '看动作 · 可修改', hExChev: s.hExOpen ? 'rotate(90deg)' : 'none', hExToggle: () => this.setState({ hExOpen: !s.hExOpen }),
      hExAdd: () => this.setState({ exSheet: { mode: 'add', di: s.dayIdx, name: '', rg: 1, n: 3 } }),
      hExList: this.plan().ex.map((e, k) => ({ n: e.name, v: `${e.lo}–${e.hi} 次 × ${e.n} 组`, tag: reqOf(e) ? '必练' : '选练', tagFg: reqOf(e) ? 'var(--color-accent-300)' : 'var(--color-neutral-500)', edit: () => this.setState({ exSheet: { mode: 'edit', di: s.dayIdx, ei: k, name: e.name, rg: Math.max(0, RANGES.findIndex(r => r[1] === e.lo)), n: e.n } }) })),
      goalSheetOn: !!s.goalSheet,
      ...(() => { const ex = this.plan().ex, e = ex[s.wEx], all = s.wSets[s.wEx].length >= this.nOf(e), last = s.wEx === ex.length - 1;
        return { wSkipOn: !s.wFin && !all && !reqOf(e) && !this.painOf(e.name), wOnSkip: last ? this.wFinish : () => this.setState({ wEx: s.wEx + 1, wW: null, wR: null }) }; })(),
      ...(s.exSheet ? (() => { const x = s.exSheet, tgt = x.mode === 'edit' ? (x.di != null ? s.plan[x.di].ex[x.ei] : this.plan().ex[s.wEx]) : null, cur = x.req ?? (tgt ? reqOf(tgt) : RANGES[x.rg][3]);
        return { exReqs: [['必练', '每次都要做完', true], ['选练', '时间不够可以跳过', false]].map(([l, sub, v]) => ({ l, sub, bd: cur === v ? 'var(--color-accent)' : 'var(--color-divider)', fg: cur === v ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ exSheet: { ...x, req: v } }) })) }; })() : {}), meGoalOpen: () => this.setState({ goalSheet: true }),
      isMePlan: s.screen === 'mePlan', isMeGame: s.screen === 'meGame', isMeRemind: s.screen === 'meRemind', isMeData: s.screen === 'meData',
      ...(() => { const p = s.profile, T = this.targets(), g = s.game, EFF = { bulk: '热量 +250 kcal · 每月约增重 0.5–1 kg', cut: '热量 −400 kcal · 每周约减 0.5 kg', recomp: '热量持平 · 体重基本不变，围度慢慢变' };
        return {
          meGoal: T.g[1], meProf: p.sex + ' · ' + f1(p.height) + ' cm · ' + f1(p.weight) + ' kg · ' + f1(p.age) + ' 岁',
          gOpts: GOALS.map(([k, l, d]) => { const on = p.goal === k; return { l, d, eff: EFF[k], bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-text)', bg: on ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)' : 'transparent', pick: () => this.setState({ profile: { ...p, goal: k } }) }; }),
          gsNumEl: React.createElement('span', { key: T.p + '-' + T.kcal, style: { display: 'inline-block', animation: 'dcPop .5s cubic-bezier(.3,1.6,.5,1) both' } }, '蛋白质 ' + T.p + ' g · 热量 ' + T.kcal.toLocaleString() + ' kcal'),
          meRows: [
            ['训练计划', s.plan.map(d => d.day).join(' / ') + ' · ' + [...s.sched.days].sort((x, y) => x - y).map(d => WD[d].slice(1)).join('、'), () => this.go('mePlan', 'me')],
            ['体检报告', s.health ? '已上传 · 计划已调整' : '选填 · 让计划更贴合', () => this.go('meHealth', 'me'), s.health ? 'var(--color-accent-300)' : null],
            ['提醒与休息', g.paused ? '休息中' : g.tRem ? g.tTime + ' · 开' : '提醒已关', () => this.go('meRemind', 'me')],
            ['功能开关', `可选功能开了 ${FEATS.filter(([k]) => ({ ...DEF_FEAT, ...(s.feat || {}) })[k]).length} / ${FEATS.length}`, () => this.go('meFeat', 'me')],
            ...(({ ...DEF_FEAT, ...(s.feat || {}) }).game ? [['积分与奖励', `${'Lv.' + (Math.floor(g.xp / 500) + 1)} · 测试中`, () => this.go('meGame', 'me')]] : []),
            ['数据与账号', '导出 · 隐私 · 注销', () => this.go('meData', 'me')],
            ['AI 服务', this.aiLabel(), () => this.go('api', 'me'), this.aiOk() ? 'var(--color-accent-300)' : null]
          ].map(([l, v, go, fg]) => ({ l, v, go, fg: fg || 'var(--color-neutral-500)' }))
        }; })(),
      mealSheetOn: !!s.mealSheet,
      recBtn: s.recBusy ? '正在想…' : s.recs ? '换一批' : '不知道吃什么？让 AI 推荐',
      dPLeft: (() => { const pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), T = this.targets(); return pS >= T.p ? '今天蛋白质够了' : '还差 ' + (T.p - pS) + ' g'; })(),
      dGroups: (() => { const SL = ['早餐', '午餐', '晚餐', '加餐'], nx = SL.find(x => x !== '加餐' && !s.meals.some(m => m.slot === x)); return SL.map(slot => { const ms = s.meals.filter(m => m.slot === slot), p = ms.reduce((a, m) => a + (m.p || 0), 0), k = ms.reduce((a, m) => a + (m.kcal || 0), 0), hot = slot === nx;
        return { slot, sum: ms.length ? p + ' g' : '', sumK: ms.length ? k + ' kcal' : '', addTxt: ms.length ? '+ 再加一份' : '+ 记' + slot, bd: hot ? 'var(--color-accent)' : 'var(--color-neutral-700)', fg: hot ? 'var(--color-accent)' : 'var(--color-neutral-400)',
          add: () => this.setState(st => ({ mealSheet: true, mealSlot: slot, recs: slot === st.mealSlot ? st.recs : null })),
          meals: ms.map(m => ({ text: m.text, by: m.by, warn: /失败|示例/.test(m.by || ''), meta: (m.kcal == null ? '估算中' : m.kcal + ' kcal') + (/失败|示例/.test(m.by || '') ? ' · ' + (/失败/.test(m.by) ? '识别失败，数值为示例' : '示例结果') : ''), p: m.p == null ? '…' : String(m.p), k: m.kcal == null ? '' : m.kcal + ' kcal', del: () => this.setState(st => ({ meals: st.meals.filter(x => x.id !== m.id) })) })) }; }); })(),
      wkSheetOn: !!s.wkSheet, painSheetOn: !!s.painSheet, wkOpen: () => this.setState({ wkSheet: true }),
      wkOn: !['bf', 'waist', 'chest', 'arm'].every(k => s.body[k] != null),
      wkSub: (() => { const miss = ['bf', 'waist', 'chest', 'arm'].filter(k => s.body[k] == null).map(k => BODY_F[k][0]); return '还差：' + miss.join('、'); })(),
      qTiles: (() => { const B = s.body, gp = s.game.pain, pad = k => () => { const [l, u, d] = BODY_F[k]; this.openPad('body.' + k, l, u, B[k], d); };
        const t = (l, v, done, tap, fg, bd) => ({ l, v, tap, fg: fg || (done ? 'var(--color-text)' : 'var(--color-neutral-500)'), bd: bd || 'transparent' });
        const sup = k => t(k === 'whey' ? '蛋白粉' : '肌酸', s.supp[k] ? '已吃' : '没吃', s.supp[k], () => this.setState({ supp: { ...s.supp, [k]: !s.supp[k] } }), s.supp[k] ? 'var(--color-accent-300)' : 'var(--color-neutral-500)');
        return [
          t('体重', B.weight != null ? f1(B.weight) : '记录', B.weight != null, pad('weight')),
          t('喝水', wv.toLocaleString(), wv > 0, () => { this.note('+250 ml', '喝水 ' + (wv + 250).toLocaleString() + ' / ' + wg.toLocaleString() + ' ml'); this.addWater(250, wg); }, wv >= wg ? 'var(--color-accent-300)' : null),
          t('睡眠', B.sleep != null ? f1(B.sleep) + 'h' : '记录', B.sleep != null, pad('sleep')),
          t('步数', B.steps != null ? B.steps.toLocaleString() : '记录', B.steps != null, pad('steps')),
          t('有氧', B.cardio != null ? B.cardio + '分' : '记录', B.cardio != null, pad('cardio')),
          sup('whey'), sup('creatine'),
          t('不舒服', gp.length > 1 ? `${gp.length} 处` : gp.length ? gp[0] : '没有', gp.length > 0, () => this.setState({ painSheet: true }), gp.length ? 'var(--color-accent-200)' : null, gp.length ? 'var(--color-accent)' : null)
        ]; })(),
      hWater: wv.toLocaleString(), hWaterT: `/ ${wg.toLocaleString()} ml`, hWaterPct: s.rIn ? Math.min(100, Math.round(wv / wg * 100)) : 0, hWaterFg: wv >= wg ? 'var(--color-accent-300)' : 'var(--color-text)',
      hWaterAdd: () => this.addWater(250, wg), hWaterSub: () => this.addWater(-250, wg),
      cyTitle: CYC.cur, cySub: CYC.curSub, cyOpen: () => this.setState({ cySheet: true }),
      cyWeeks: [0, 1, 2, 3].map(i => ({ bg: i < 3 ? 'var(--color-accent)' : 'linear-gradient(90deg, var(--color-accent-600) 15%, var(--color-neutral-800) 15%)', sh: i < 3 ? '0 0 6px color-mix(in srgb, var(--color-accent) 45%, transparent)' : 'none' })),
      cyOn: !!s.cySheet, cyK: CYC.k, cyH: CYC.h, cyStats: CYC.stats.map(([l, v, d]) => ({ l, v, d })), cyPR: CYC.pr.map(([n, v]) => ({ n, v })), cyAI: CYC.ai,
      cyShare: () => { this.setState({ cySheet: false }); this.note('✓', '分享图已生成 · 长按保存到相册'); },
      hPhotoCmp: () => { this.setState({ wkSheet: false }); this.go('photo', 'home'); }, hxPR: () => this.go('pr', 'history'),
      phDiff: PH_DIFF.map(([l, a, b, d]) => ({ l, a, b, d })),
      exportCsv: this.exportCsv, exportJson: this.exportJson, importJson: this.importJson, dataMsgOn: !!s.dataMsg, dataMsg: s.dataMsg,
      dSlotNow: s.mealSlot, dOnPhoto: this.dOnPhoto,
      dFav: FAV.slice(0, 3).map(([tag, t, p, k]) => ({ tag, t, p: `${p} g`, k: `${k} kcal`, add: () => this.addMeal(t, p, k, '常吃 · 一键记') })),
      wFeels: FEELS.map((l, i) => ({ l: ['感觉轻松', '刚刚好', '做到力竭'][i], ...sel(s.wFeel === i), fg: s.wFeel === i ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ wFeel: i }) })),
      wSwap: this.swOpen, wRestAdd: () => this.setState(st => st.wRest ? { wRest: { ...st.wRest, end: Math.max(st.wRest.end, Date.now()) + 30000, total: st.wRest.total + 30, buzz: false } } : null),
      wuOn: wuL.length > 0, wuCnt: `${wuT.length} / ${wuL.length}`, wuShow: wuL.length > 0 && s.wuOpen === e.name, wuRow: wuL.length > 0 && s.wuOpen !== e.name, wuToggle: () => this.setState({ wuOpen: s.wuOpen === e.name ? null : e.name }),
      wuList: wuL.map((x, i) => { const on = wuT.includes(i); return { w: x[2] || `${f1(x[0])}`, r: x[1], ...sel(on), fg: on ? 'var(--color-accent-200)' : 'var(--color-text)', tick: () => this.setState(st => ({ wu: { ...st.wu, [wuKey]: on ? wuT.filter(k => k !== i) : [...wuT, i] } })) }; }),
      ...(() => {
        const A = s.swAI && s.swAI.for === e.name ? s.swAI : null, busy = !!(A && A.busy), lr = e.last[1];
        const loc = (SWAP[e.name] || localAlts(e.name)).map(([n, ratio, nt]) => { const w = ratio ? r25((e.last[0] || 0) * ratio) : (n === '高位下拉' ? r25(bw * .7) : 0); return { n, w, r: lr.length ? Math.min(...lr) : e.lo, nt: nt || '', why: '' }; });
        const list = A && A.list && A.list.length ? A.list : loc;
        return {
          swOn: !!s.swSheet, swBusy: busy, swReady: !busy, swSkel: [1, 2, 3],
          swSub: `${e.name} 上次 ${e.last[0] ? f1(e.last[0]) + ' kg' : '自重'}${lr.length ? ' × ' + lr.join('·') : ''}。下面是同样练到${e.big ? '这个部位的大动作' : '这个部位'}、你现在能用的替代。`,
          swBy: busy ? 'AI 正在按你的动作和记录找替代、算重量…' : A && A.list ? `AI 推荐 · ${this.aiName()} · 重量按你上次的表现换算` : A && A.err ? `AI 没连上（${A.err}），先按本地规则估算` : '本地规则估算',
          swCanAsk: !busy && this.aiOk() && !s.offline, swAsk: () => this.swAsk(),
          swList: list.map(x => ({ n: x.n, w: x.w ? `${f1(x.w)} kg × ${x.r}${x.nt ? ' · ' + x.nt : ''}` : `${x.nt || '自重'} × ${x.r}`, why: x.why, whyOn: !!x.why, pick: () => this.swapTo(x.n, x.w) }))
        };
      })()
    };
    if (s.photoBusy) out.dHint = '正在识别照片…';
    return Object.assign(out, this.vPR());
  }
  vPR() {
    const s = this.state, bw = s.profile.weight || 65, rows = [];
    Object.entries(HIST).forEach(([k, v]) => { let b = v[0]; v.forEach(x => { if (e1rm(x[1], x[2]) > e1rm(b[1], b[2])) b = x; }); rows.push({ n: k, w: b[1], r: b[2], d: b[0], gain: e1rm(b[1], b[2]) - e1rm(v[0][1], v[0][2]) }); });
    const seen = new Set(rows.map(r => r.n));
    s.plan.forEach(d => d.ex.forEach(e => { if (seen.has(e.name) || !e.last[1].length) return; seen.add(e.name); rows.push({ n: e.name, w: e.last[0], r: Math.max(...e.last[1]), d: '上次', gain: 0 }); }));
    this.plan().ex.forEach((e, i) => (s.wSets[i] || []).forEach(x => { const r = rows.find(y => y.n === e.name); if (r && r.w && e1rm(x.w, x.r) > e1rm(r.w, r.r)) Object.assign(r, { w: x.w, r: x.r, d: '今天', today: true }); }));
    const newN = rows.filter(r => r.today || /^(9\/(1[3-9]|2\d|30)|10\/)/.test(r.d)).length;
    return {
      hxPRTxt: `${rows.length} 个动作 · 近 30 天破纪录 ${newN} 次`, prHead: `${rows.length} 个动作的最好成绩`, prSub: `近 30 天破纪录 ${newN} 次`,
      prList: rows.map(r => ({ n: r.n, best: r.w ? `${f1(r.w)} kg × ${r.r}` : `自重 × ${r.r}`, rm: r.w ? `估算 1RM ${f1(e1rm(r.w, r.r))} kg` : '自重动作', d: r.d, gain: r.gain > 0 ? `↑${f1(r.gain)} kg` : '', fg: r.today ? 'var(--color-accent)' : 'var(--color-neutral-500)' })),
      prMiles: [['深蹲', '1× 体重', 50, bw], ['平板卧推', '0.75× 体重', 40, bw * .75], ['硬拉', '1.25× 体重', 60, bw * 1.25]].map(([n, l, v, t]) => ({ l: `${n} · ${l}`, v: `${f1(v)} / ${f1(t)} kg`, pct: s.rIn ? Math.min(100, Math.round(v / t * 100)) : 0 }))
    };
  }
  pickRange = k => this.setState({ rRange: k, report: null, repErr: '' });
  rangeInfo() {
    const s = this.state, E = pd(R_END), S = pd(R_START), sk = n => n <= 1 ? 'd1' : n <= 3 ? 'd3' : n <= 10 ? 'w' : n <= 45 ? 'm' : 'y';
    if (s.rRange === 'custom') { const a = pd(s.rFrom), b = pd(s.rTo), n = Math.round((b - a) / 864e5) + 1; return { k: 'custom', l: `${md(a)} – ${md(b)}`, title: '自定义区间报告', date: `${md(a)} – ${md(b)} · 共 ${n} 天`, days: n, sk: sk(n) }; }
    const p = RANGES_R.find(r => r[0] === s.rRange) || RANGES_R[2], n = p[2] || Math.round((E - S) / 864e5) + 1, a = new Date(E - (n - 1) * 864e5), early = a < S;
    return { k: p[0], l: p[1], title: `${p[1]}报告`, date: n === 1 ? md(E) : `${md(early ? S : a)} – ${md(E)}${early ? ' · 记录从 8月24日开始' : ''}`, days: n, sk: sk(n) };
  }
  vReport() {
    const s = this.state, ri = this.rangeInfo(), rg = [ri.k, ri.l], smp = R_SAMPLE[ri.sk], rep = s.report || smp[1] || SAMPLE_REPORT, rs = s.rSheet;
    const chip = on => ({ bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', bg: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent' });
    const rsDays = rs ? Math.round((pd(rs.to) - pd(rs.from)) / 864e5) + 1 : 0;
    const live = ri.sk === 'd1' && s.rRange !== 'custom' ? (() => {
      const P = this.plan(), T = this.targets(), done = s.wSets.reduce((a, x) => a + x.length, 0), all = P.ex.reduce((a, e) => a + e.n, 0);
      const pS = s.meals.reduce((a, m) => a + (m.p || 0), 0), kS = s.meals.reduce((a, m) => a + (m.kcal || 0), 0), bw = s.body.weight;
      const did = P.ex.map((e, i) => [e, s.wSets[i] || []]).filter(x => x[1].length).map(([e, w]) => `${e.name} ${w.map(x => `${x.w ? f1(x.w) : '自重'}×${x.r}`).join(' · ')}`).join('；');
      const left = P.ex.filter((e, i) => reqOf(e) && !this.painOf(e.name) && (s.wSets[i] || []).length < e.n).map(e => e.name);
      const tr = s.wFin ? `今天${P.day}日已完成，共 ${done} 组。${did}。` : done ? `今天${P.day}日进行中，已做 ${done}/${all} 组。${did}。${left.length ? `\n还剩必练：${left.join('、')}。` : '必练都做完了。'}` : `今天${P.day}日还没开始，共 ${P.ex.length} 个动作 ${all} 组。`;
      const slots = s.meals.map(m => m.slot).filter((x, i, a) => a.indexOf(x) === i).join('、');
      const dt = s.meals.length ? `已记录${slots}，蛋白质 ${pS} / ${T.p} g，热量 ${kS.toLocaleString()} / ${T.kcal.toLocaleString()} kcal。${pS < T.p ? `还差 ${T.p - pS} g 蛋白质，约等于鸡胸肉 ${Math.round((T.p - pS) / 23 * 10) * 10} g。` : '蛋白质已经够了。'}` : '今天还没有记录饮食。';
      return { stats: [{ l: '训练', v: s.wFin ? '已完成' : `${done}/${all} 组` }, { l: '蛋白质', v: `${pS} g` }, { l: '体重', v: bw != null ? `${f1(bw)} kg` : '未记录' }],
        secs: [['训练', tr], ['饮食', dt], ['身体', bw != null ? `今天体重 ${f1(bw)} kg。` : '今天还没称体重。']] };
    })() : null;
    return {
      rRanges: RANGES_R.map(([k, l]) => ({ l, ...chip(s.rRange === k), pick: () => this.pickRange(k) })),
      rCustom: s.rRange === 'custom' ? `${md(pd(s.rFrom))} – ${md(pd(s.rTo))}` : '自定义', rCustomOpen: () => this.setState({ rSheet: { from: s.rFrom, to: s.rTo } }), ...Object.fromEntries(Object.entries(chip(s.rRange === 'custom')).map(([k, v]) => ['rc' + k, v])),
      rTitle: ri.title, rDate: ri.date,
      rStats: live ? live.stats : ['训练', '日均蛋白质', ri.days === 1 ? '体重' : '体重变化'].map((l, i) => ({ l, v: smp[0][i] })),
      rSheetOn: !!rs, rSheetClose: () => this.setState({ rSheet: null }), rMin: R_START, rMax: R_END,
      rsFrom: rs ? rs.from : '', rsTo: rs ? rs.to : '', rsOnFrom: ev => ev.target.value && this.setState({ rSheet: { ...rs, from: ev.target.value } }), rsOnTo: ev => ev.target.value && this.setState({ rSheet: { ...rs, to: ev.target.value } }),
      rsInfo: rsDays > 0 ? `${md(pd(rs.from))} – ${md(pd(rs.to))} · 共 ${rsDays} 天` : '开始日期要早于结束日期', rsOk: rsDays > 0, rsApply: () => rsDays > 0 && this.setState({ rRange: 'custom', rFrom: rs.from, rTo: rs.to, rSheet: null, report: null, repErr: '' }),
      rsQuick: [['本月', '2026-10-01', R_END], ['上个月', '2026-09-01', '2026-09-30'], ['最近两周', '2026-09-29', R_END], ['开始至今', R_START, R_END]].map(([l, a, b]) => ({ l, ...chip(rs && rs.from === a && rs.to === b), pick: () => this.setState({ rSheet: { from: a, to: b } }) })),
      rSrc: s.report ? `${this.aiName()} · 刚刚生成` : live ? (this.aiOk() ? '按今天的记录汇总 · 点下方按钮让 AI 给建议' : '按今天的记录汇总 · 配置 AI 后可给建议') : (s.api.key ? '示例报告 · 点下方按钮用你的数据生成' : '示例报告 · 配置 API 后可用你的数据生成'),
      rSecs: (live && !s.report ? live.secs : rep).filter(([h]) => s.report || !/建议/.test(h)).map(([h, t]) => ({ h, t })),
      advOn: !s.report, advList: ADV.map(([t, why], i) => { const st = (s.adv || {})[i], set = v => this.setState(x => ({ adv: { ...(x.adv || {}), [i]: v } })); return { n: String(i + 1), t, why, open: !st, done: !!st, st: st === 'ok' ? '已采纳 · 下次训练自动生效' : '没采纳 · 计划保持不变', stFg: st === 'ok' ? 'var(--color-accent-300)' : 'var(--color-neutral-400)', ok: () => { set('ok'); this.note('✓', '已写进下次计划'); }, no: () => set('no'), undo: () => set(null) }; }),
      rGo: this.aiOk() ? this.analyze : () => this.go('api', 'report'), rBtnTxt: this.aiOk() ? (s.repBusy ? '分析中…' : `分析${rg[1]}的数据`) : this.aiBuiltin() ? '今天的免费次数用完了' : '先配置 AI 接口',
      rErrOn: !!s.repErr, rErr: s.repErr
    };
  }
  vMe(T) {
    const s = this.state, p = s.profile;
    return {
      mGoals: GOALS.map(([k, l]) => ({ l, bd: p.goal === k ? 'var(--color-accent)' : 'transparent', fg: p.goal === k ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ profile: { ...p, goal: k } }) })),
      mFields: Object.entries(PROF_F).map(([k, [l, u, d]]) => ({ l, v: `${p[k] == null ? '—' : f1(p[k])} ${u}`, open: () => this.openPad('profile.' + k, l, u, p[k], d) })),
      mTarget: `蛋白质 ${T.p} g · 热量 ${T.kcal.toLocaleString()} kcal`,
      mPlan: this.schedRows().map((r, i) => ({ ...r, open: !!s.mOpen[i], chev: s.mOpen[i] ? 'rotate(90deg)' : 'none', cnt: `${s.plan[i % s.plan.length].ex.length} 个动作`, toggle: () => this.setState(st => ({ mOpen: { ...st.mOpen, [i]: !st.mOpen[i] } })), add: () => this.setState({ exSheet: { mode: 'add', di: i % s.plan.length, name: '', rg: 1, n: 3 } }), list: s.plan[i % s.plan.length].ex.map((e, k) => ({ edit: () => this.setState({ exSheet: { mode: 'edit', di: i % s.plan.length, ei: k, name: e.name, rg: Math.max(0, RANGES.findIndex(r => r[1] === e.lo)), n: e.n } }), n: e.name, v: `${e.lo}–${e.hi} 次 × ${e.n} 组`, tag: reqOf(e) ? '必练' : '选练', tagFg: reqOf(e) ? 'var(--color-accent-300)' : 'var(--color-neutral-500)' })) })), mDays: this.dayChips(), mSchedTxt: s.sched.mode === 'rec' ? `推荐安排 · 每周 ${s.sched.days.length} 练` : `自选 · 每周 ${s.sched.days.length} 练`,
      mRecOn: s.sched.mode !== 'rec', mUseRec: this.useRec,
      mApi: this.aiLabel(), mApiFg: this.aiOk() ? 'var(--color-accent-300)' : 'var(--color-neutral-500)',
      mGoApi: () => this.go('api', 'me'), mRedo: () => this.setState({ screen: 'onboard', obStep: 0, back: null })
    };
  }
  vApi() {
    const s = this.state, a = s.api, ok = s.apiMsg === 'ok';
    return {
      aUrl: a.url, aKey: a.key, aModel: a.model, aOnUrl: this.setApi('url'), aOnKey: this.setApi('key'), aOnModel: this.setApi('model'),
      aKeyType: s.showKey ? 'text' : 'password', aEye: s.showKey ? '隐藏' : '显示', aToggleKey: () => this.setState({ showKey: !s.showKey }),
      aModels: ['deepseek-flash', 'deepseek-v4-pro'].map(m => ({ m, bd: a.model === m ? 'var(--color-accent)' : 'var(--color-divider)', fg: a.model === m ? 'var(--color-accent-200)' : 'var(--color-neutral-400)', pick: () => this.setState({ api: { ...a, model: m }, apiMsg: '' }) })),
      aTest: this.testApi, aTestTxt: s.apiBusy ? '测试中…' : '测试连接',
      aMsgOn: !!s.apiMsg, aMsg: ok ? '连接成功，可以用了。' : `连接失败：${s.apiMsg}`, aMsgFg: ok ? 'var(--color-accent-300)' : 'var(--color-neutral-300)',
      aClear: () => this.setState({ api: { ...a, key: '' }, apiMsg: '' }),
      aOwn: !this.aiBuiltin(), aBuilt: this.aiBuiltin(),
      aModes: [['builtin', '内置 AI', '推荐 · 不用设置'], ['own', '自带 API Key', '用自己的账号']].map(([k, l, d]) => { const on = (a.mode || 'builtin') === k; return { l, d, bd: on ? 'var(--color-accent)' : 'var(--color-divider)', fg: on ? 'var(--color-accent-200)' : 'var(--color-text)', pick: () => this.setState({ api: { ...a, mode: k }, apiMsg: '' }) }; }),
      aQuota: `${this.quotaUsed()} / ${AI_FREE} 次`, aQuotaPct: Math.round(this.quotaUsed() / AI_FREE * 100),
      aPriv: this.aiBuiltin() ? '只把你的训练、饮食和身体记录发到我们的服务器生成建议，不发头像和照片，不用于其他用途。' : '数据从你的手机直接发给你填的服务商，不经过我们的服务器。不发头像和照片。'
    };
  }
}

module.exports = { Component, DEF_PROPS: {"weightStep":"2.5","restPreset":"大动作 3 分 / 小动作 90 秒"}, AI_FREE, KEY, PERSIST, FEATS, SYS, PROG_SYS, CHAT_SYS };
