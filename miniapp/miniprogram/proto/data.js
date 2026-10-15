// 真实数据仓库：把设计稿里写死的示例数据（HIST、BW_ALL、CYC、PH_HIST、R_SAMPLE、FAV…）
// 换成按用户自己的训练、饮食、身体记录计算的结果。
// logic.js（由设计稿生成）直接引用这里的对象和数组，所以重算时「原地修改」，保证引用不变。
// 纯计算、无副作用，便于在 Node 里测试。

const WDN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const lbl = d => `${d.getMonth() + 1}/${d.getDate()}`;
const md = d => `${d.getMonth() + 1}月${d.getDate()}日`;
const dayMs = 864e5;
const f1 = v => String(Math.round(v * 10) / 10);
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f1(Math.abs(v));

// 可以注入「今天」（测试用）
let nowFn = () => new Date();
const today = () => { const n = nowFn(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const daysBetween = (a, b) => Math.round((b - a) / dayMs);
const monday = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

// 新动作的起始重量（没有任何记录时）：杠铃动作从空杆开始，小动作用轻重量
const STARTER = {
  '上斜卧推': 20, '平板卧推': 20, '杠铃肩推': 20, '侧平举飞鸟': 4, '三头下压': 10, '硬拉': 40, '引体向上': 0, '杠铃划船': 20,
  '后束飞鸟': 4, '面拉': 10, '二头弯举': 6, '深蹲': 20, '卷腹': 0, '臀桥': 20, '哑铃卧推': 8, '高位下拉': 25, '坐姿划船': 25,
  '腿举': 40, '罗马尼亚硬拉': 30, '保加利亚分腿蹲': 6, '哑铃飞鸟': 5, '腿弯举': 15, '锤式弯举': 6, '平板支撑': 0
};

const Data = {
  // ── 设计稿常量的替身（被 logic.js 引用，只能原地修改）
  HIST: {},
  BW: [],
  BW_ALL: [],
  PH_HIST: [],
  PH_DIFF: [],
  CYC: { cur: '', curSub: '', k: '', h: '', stats: [], pr: [], ai: '', doneWeeks: 0 },
  R_SAMPLE: {},
  SAMPLE_REPORT: [],
  ADV: [],
  FAV: [],
  // ── 原始记录（服务端为准，本地缓存一份供离线启动）
  workouts: [],
  meals: [],
  body: [],
  firstDay: null,
  schedCount: 3,
  _dates: [],

  setNow(fn) { nowFn = fn; },
  todayIso: () => iso(today()),
  todayWd: () => (today().getDay() + 6) % 7,
  /** 打卡庆祝里的本周一到周日：打过卡的日子打勾，今天高亮 */
  ckWeek(days) {
    const wd = Data.todayWd(), mon = monday(today()), set = new Set(days || []);
    return ['一', '二', '三', '四', '五', '六', '日'].map((l, i) => ({ l, today: i === wd, on: set.has(iso(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i))) }));
  },
  /** 本周已打卡天数 */
  ckThisWeek(days) { const m = iso(monday(today())); return (days || []).filter(d => d >= m && d <= iso(today())).length; },
  thisMonday: () => iso(monday(today())),
  /** 今天往前 / 往后 off 天那天有没有训练记录 */
  workedOn(off) { const d = iso(new Date(today().getTime() + off * dayMs)); return this.workouts.some(w => w.date === d); },
  /** 某周（周一 ISO）训练了几次 */
  weekCount(mon) { const end = iso(new Date(fromIso(mon).getTime() + 7 * dayMs)); return this.workouts.filter(w => w.date >= mon && w.date < end).length; },
  todayLabel: () => { const d = today(); return `${lbl(d)} ${WDN[d.getDay()]}`; },
  rEnd: () => iso(today()),
  rStart() { return this.firstDay && this.firstDay < iso(today()) ? this.firstDay : iso(today()); },
  daysUsed() { return this.firstDay ? daysBetween(fromIso(this.firstDay), today()) + 1 : 1; },
  /** 'M/D' 或 'M/D 周X' → 最近一个不晚于明天的日期（跨年时自动取去年） */
  parseMD(t) {
    const [m, d] = String(t).split(' ')[0].split('/').map(Number), t0 = today();
    let x = new Date(t0.getFullYear(), m - 1, d);
    if (x - t0 > dayMs) x = new Date(t0.getFullYear() - 1, m - 1, d);
    return x;
  },
  /** 补录可选的日期：昨天起往前 n 天 */
  recentDays(n) {
    const t = today();
    return Array.from({ length: n }, (_, i) => { const d = new Date(t - (i + 1) * dayMs); return `${lbl(d)} ${WDN[d.getDay()]}`; });
  },
  rsQuick() {
    const t = today(), m0 = new Date(t.getFullYear(), t.getMonth(), 1), p0 = new Date(t.getFullYear(), t.getMonth() - 1, 1), p1 = new Date(t.getFullYear(), t.getMonth(), 0);
    return [['本月', iso(m0), iso(t)], ['上个月', iso(p0), iso(p1)], ['最近两周', iso(new Date(t - 13 * dayMs)), iso(t)], ['开始至今', this.rStart(), iso(t)]];
  },
  /** 某动作历史最好重量（里程碑进度用） */
  bestOf(name) {
    let b = 0;
    this.workouts.forEach(w => w.exercises.forEach(e => { if (e.name === name) e.sets.forEach(s => { if (s.w > b) b = s.w; }); }));
    return b;
  },
  /** 计划里某动作的「上次」：今天之前最近一次做这个动作的最大重量和那几组的次数 */
  lastOf(e) {
    const t = iso(today());
    for (const w of this.workouts) { // 已按日期倒序
      if (w.date >= t) continue;
      const x = w.exercises.find(y => y.name === e.name && y.sets.length);
      if (!x) continue;
      const top = Math.max(...x.sets.map(s => s.w));
      return [top, x.sets.filter(s => s.w === top).map(s => s.r)];
    }
    return [STARTER[e.name] != null ? STARTER[e.name] : e.big ? 20 : 5, []];
  },
  /** 进步页「最近训练」列表（设计稿 sess 的格式） */
  sessList() {
    return this.workouts.map(w => ({
      id: w.clientId, d: (() => { const d = fromIso(w.date); return `${lbl(d)} ${WDN[d.getDay()]}`; })(), t: w.dayName,
      vol: volumeOf(w), ex: w.exercises.filter(e => e.sets.length).map(e => [e.name, `${e.sets[0].w || '自重'} × ${e.sets.map(s => s.r).join('·')}`])
    }));
  },
  /** 连续按计划完成的周数（本周没练够不算断）和历史最长 */
  /** 只看本周之前的完整周（用来给旧数据初始化连续周数，之后按周结算） */
  weekStreak() {
    const target = Math.max(1, this.schedCount), cnt = {};
    this.workouts.forEach(w => { const k = iso(monday(fromIso(w.date))); cnt[k] = (cnt[k] || 0) + 1; });
    let cur = 0, best = 0, run = 0;
    const thisMon = monday(today());
    const first = this.workouts.length ? monday(fromIso(this.workouts[this.workouts.length - 1].date)) : thisMon;
    for (let d = new Date(first); d < thisMon; d = new Date(d.getTime() + 7 * dayMs)) {
      const ok = (cnt[iso(d)] || 0) >= target;
      if (ok) { run++; best = Math.max(best, run); } else run = 0;
    }
    cur = run;
    return { weeks: cur, best };
  },
  emptyChart() {
    const t = today();
    return { pts: '', hits: [], dots: [], tipOn: false, tip: {}, first: { v: 0, w: 0, r: 0, lbl: '', d: t }, last: { v: 0, w: 0, r: 0, lbl: '', d: t }, n: 0, span: 0, info: '还没有足够的记录' };
  },
  /** 身体照片对比至少需要一条记录：没有测量时用今天的数值占位 */
  phFallback(body) {
    const t = today(), b = body || {};
    return [[lbl(t), 1, b.weight || 0, b.waist || 0, b.chest || 0, b.bf || 0]];
  },

  /**
   * 新用户 / 重置时的初始状态：在原型默认值的基础上，把示例饮食、身体数据、训练历史、积分、打卡天数换成空白，
   * 训练计划的「上次」按真实记录（没有记录时用起始重量）。
   */
  realSeed(s, PLAN) {
    const n = this.workouts.length, tracked = Object.keys(this.HIST), q = this.rsQuick(), ws = this.weekStreak();
    return Object.assign(s, {
      meals: [], mealId: 1,
      body: { water: 0, weight: null, bf: null, steps: null, sleep: null, cardio: null, waist: null, chest: null, arm: null },
      supp: { whey: false, creatine: false },
      sess: this.sessList(), sessId: 1,
      hxTracked: tracked, hEx: tracked[0] || '平板卧推',
      plan: this.withLast(PLAN),
      game: Object.assign({}, s.game, { xp: 0, weeks: ws.weeks, best: ws.best }),
      ck: { done: false }, ckDays: [],
      coldN: n < 3 ? n : null,
      rFrom: q[1][1], rTo: q[1][2],
      day: this.todayIso()
    });
  },
  /** 计划里每个动作的「上次」换成真实记录 */
  withLast(plan) {
    return JSON.parse(JSON.stringify(plan)).map(d => Object.assign(d, { ex: d.ex.map(e => Object.assign(e, { last: this.lastOf(e) })) }));
  },

  /** 用全部原始记录重算所有派生数据 */
  setAll({ workouts, meals, body }) {
    if (workouts) this.workouts = workouts.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (meals) this.meals = meals.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (body) this.body = body.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    this.rebuild();
  },
  upsertWorkout(w) { this.workouts = [w, ...this.workouts.filter(x => x.clientId !== w.clientId)]; this.setAll({ workouts: this.workouts }); },
  removeWorkout(cid) { this.setAll({ workouts: this.workouts.filter(x => x.clientId !== cid) }); },
  upsertMeal(m) { this.setAll({ meals: [...this.meals.filter(x => x.clientId !== m.clientId), m] }); },
  removeMeal(cid) { this.setAll({ meals: this.meals.filter(x => x.clientId !== cid) }); },
  upsertBody(b) { this.setAll({ body: [...this.body.filter(x => x.date !== b.date), b] }); },
  workoutByCid(cid) { return this.workouts.find(w => w.clientId === cid) || null; },

  rebuild() {
    const W = this.workouts, asc = W.slice().reverse(), B = this.body, M = this.meals, t = today();
    const dates = [...W.map(w => w.date), ...M.map(m => m.date), ...B.map(b => b.date)].sort();
    this.firstDay = dates[0] || this.firstDay;

    // HIST：每个负重动作每次训练的最大重量和对应次数；至少 2 次才出曲线
    const h = {};
    asc.forEach(w => w.exercises.forEach(e => {
      const ws = e.sets.filter(s => s.w > 0);
      if (!ws.length) return;
      const top = Math.max(...ws.map(s => s.w)), r = Math.max(...ws.filter(s => s.w === top).map(s => s.r));
      (h[e.name] = h[e.name] || []).push([lbl(fromIso(w.date)), top, r]);
    }));
    replaceObj(this.HIST, Object.fromEntries(Object.entries(h).filter(([, v]) => v.length >= 2)));

    // 体重：曲线用全部，BW 取最近 14 次
    const bw = B.filter(b => b.weight != null).map(b => ({ d: fromIso(b.date), lbl: lbl(fromIso(b.date)), v: Number(b.weight) }));
    replaceArr(this.BW_ALL, bw);
    replaceArr(this.BW, bw.slice(-14).map(x => x.v));

    // 每周测量（腰围 / 胸围 / 体脂）：缺的项沿用上一次
    const ph = [], last = {}, first = this.firstDay ? fromIso(this.firstDay) : t;
    B.forEach(b => {
      ['weight', 'waist', 'chest', 'bf'].forEach(k => { if (b[k] != null) last[k] = Number(b[k]); });
      if (b.waist != null || b.chest != null || b.bf != null) ph.push([lbl(fromIso(b.date)), daysBetween(first, fromIso(b.date)) + 1, last.weight || 0, last.waist || 0, last.chest || 0, last.bf || 0]);
    });
    replaceArr(this.PH_HIST, ph);
    const diff = (i, l, u) => { const a = ph[0][i], z = ph[ph.length - 1][i], d = Math.round((z - a) * 10) / 10; return [l, `${f1(a)} ${u}`, `${f1(z)} ${u}`, d ? `${sign(d)} ${u}` : '持平']; };
    replaceArr(this.PH_DIFF, ph.length ? [diff(2, '体重', 'kg'), diff(3, '腰围', 'cm'), diff(4, '胸围', 'cm'), diff(5, '体脂率', '%')] : []);

    this.rebuildCycle();
    this.rebuildReports();
    this.rebuildFav();
    replaceArr(this.SAMPLE_REPORT, []);
    replaceArr(this.ADV, []);
  },

  // 4 周一个周期，从第一次训练那周的周一算起
  rebuildCycle() {
    const W = this.workouts, C = this.CYC, t = today(), planned4 = Math.max(1, this.schedCount) * 4;
    if (!W.length) {
      Object.assign(C, { cur: '第 1 周期 · 还没开始', curSub: '完成第一次训练后开始计算', k: '第 1 周期', h: '还没有训练记录', doneWeeks: 0, pr: [],
        stats: [['训练', `0 / ${planned4} 次`, '完成率 0%'], ['总容量', '0 kg', '练完自动累计'], ['体重', '—', ''], ['腰围', '—', '']], ai: '完成一个 4 周周期后，这里会总结这 4 周的变化。' });
      return;
    }
    const start = monday(fromIso(W[W.length - 1].date)), since = daysBetween(start, t), idx = Math.floor(since / 28), week = Math.floor((since % 28) / 7) + 1;
    const cs = new Date(start.getTime() + idx * 28 * dayMs), ce = new Date(cs.getTime() + 27 * dayMs);
    // 周期总结：有上一个完整周期就总结上一个，否则总结本周期到目前为止
    const ri = idx > 0 ? idx - 1 : idx, rs = new Date(start.getTime() + ri * 28 * dayMs), re = new Date(rs.getTime() + 27 * dayMs);
    const inR = W.filter(w => { const d = fromIso(w.date); return d >= rs && d <= re; }).reverse();
    const vol = inR.reduce((a, w) => a + volumeOf(w), 0);
    const wk = k => inR.filter(w => Math.floor(daysBetween(rs, fromIso(w.date)) / 7) === k).reduce((a, w) => a + volumeOf(w), 0);
    const v1 = wk(0), v4 = wk(idx > 0 ? 3 : week - 1);
    const bodyIn = k => this.body.filter(b => b[k] != null && fromIso(b.date) >= rs && fromIso(b.date) <= re).map(b => Number(b[k]));
    const ch = (k, u) => { const v = bodyIn(k); if (!v.length) return ['—', '']; const d = Math.round((v[v.length - 1] - v[0]) * 10) / 10; return [`${f1(v[0])} → ${f1(v[v.length - 1])} ${u}`, d ? `${sign(d)} ${u}` : '持平']; };
    const pr = [];
    const firstTop = {}, bestTop = {};
    inR.forEach(w => w.exercises.forEach(e => {
      if (!e.big) return;
      const ws = e.sets.filter(s => s.w > 0);
      if (!ws.length) return;
      const top = Math.max(...ws.map(s => s.w));
      if (firstTop[e.name] == null) firstTop[e.name] = top;
      bestTop[e.name] = Math.max(bestTop[e.name] || 0, top);
    }));
    Object.keys(firstTop).slice(0, 4).forEach(n => pr.push([n, `${f1(firstTop[n])} → ${f1(bestTop[n])} kg`]));
    const up = pr.filter(([n]) => bestTop[n] > firstTop[n]).map(([n]) => n);
    const done = inR.length;
    Object.assign(C, {
      cur: `第 ${idx + 1} 周期 · 第 ${week} 周`,
      curSub: `还剩 ${daysBetween(t, ce) + 1} 天 · 完成 +200`,
      k: `第 ${ri + 1} 周期 · ${md(rs)} – ${md(re)}`,
      h: idx > 0 ? `4 周练了 ${done} 次${done >= planned4 ? '，一次没落' : `，计划 ${planned4} 次`}` : `本周期已练 ${done} 次 · 第 ${week} / 4 周`,
      doneWeeks: week - 1,
      stats: [
        ['训练', `${done} / ${planned4} 次`, `完成率 ${Math.round(done / planned4 * 100)}%`],
        ['总容量', `${vol.toLocaleString()} kg`, v1 && v4 && v4 !== v1 ? `最近一周比第 1 周 ${v4 > v1 ? '+' : '−'}${Math.round(Math.abs(v4 - v1) / v1 * 100)}%` : '练完自动累计'],
        ['体重', ...ch('weight', 'kg')],
        ['腰围', ...ch('waist', 'cm')]
      ],
      pr,
      ai: up.length ? `${up.join('、')}在涨，继续按计划一次比一次多一点。` : pr.length ? '重量还没有变化：先把每组次数做满，再加重。' : '完成大动作训练后，这里会显示每个动作的变化。'
    });
  },

  // 报告页各时间段的统计（生成 AI 报告前展示真实汇总）
  rebuildReports() {
    const R = this.R_SAMPLE, t = today();
    replaceObj(R, {});
    [['d1', 1], ['d3', 3], ['w', 7], ['m', 30], ['y', 0]].forEach(([k, n]) => {
      const from = n ? iso(new Date(t - (n - 1) * dayMs)) : '0000-00-00', to = iso(t), inR = x => x.date >= from && x.date <= to;
      const W = this.workouts.filter(inR), M = this.meals.filter(inR), B = this.body.filter(inR);
      const days = n || Math.max(1, this.daysUsed());
      const mDays = new Set(M.map(m => m.date)).size, p = M.reduce((a, m) => a + (m.protein || 0), 0), kc = M.reduce((a, m) => a + (m.kcal || 0), 0);
      const avgP = mDays ? Math.round(p / mDays) : 0, avgK = mDays ? Math.round(kc / mDays) : 0;
      const ws = B.filter(b => b.weight != null).map(b => Number(b.weight)), sl = B.filter(b => b.sleep != null).map(b => Number(b.sleep));
      const wTxt = !ws.length ? (n === 1 ? '未记录' : '—') : n === 1 ? `${f1(ws[ws.length - 1])} kg` : `${sign(Math.round((ws[ws.length - 1] - ws[0]) * 10) / 10) || '0'} kg`;
      const sets = W.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0), vol = W.reduce((a, w) => a + volumeOf(w), 0);
      const secs = [
        ['训练', W.length ? `${days} 天里练了 ${W.length} 次，共 ${sets} 组，总容量 ${vol.toLocaleString()} kg。` : '这段时间还没有训练记录。'],
        ['饮食', mDays ? `记录了 ${mDays} 天饮食，蛋白质日均 ${avgP} g，热量日均 ${avgK.toLocaleString()} kcal。` : '这段时间还没有饮食记录。'],
        ['身体', ws.length ? `体重 ${f1(ws[0])} → ${f1(ws[ws.length - 1])} kg${sl.length ? `，睡眠平均 ${f1(sl.reduce((a, x) => a + x, 0) / sl.length)} 小时` : ''}。` : '这段时间还没称体重。']
      ];
      R[k] = [[`${W.length} 次`, `${avgP} g`, wTxt], secs];
    });
    R.q = R.y;
    R.all = R.y;
  },

  // 「照搬昨天 / 常吃」：昨天同一餐优先，其次这一餐最常吃的，再次所有餐里最常吃的
  rebuildFav() {
    const y = iso(new Date(today() - dayMs)), M = this.meals;
    const freq = list => { const c = {}; list.forEach(m => { c[m.text] = c[m.text] || { n: 0, m }; c[m.text].n++; }); return Object.values(c).sort((a, b) => b.n - a.n)[0]; };
    replaceArr(this.FAV, ['早餐', '午餐', '晚餐', '加餐'].map(slot => {
      const yd = M.filter(m => m.date === y && m.slot === slot).pop();
      if (yd) return [`昨天${slot}`, yd.text, yd.protein || 0, yd.kcal || 0];
      const f = freq(M.filter(m => m.slot === slot)) || freq(M);
      return f ? [`常吃 · ${f.n} 次`, f.m.text, f.m.protein || 0, f.m.kcal || 0] : ['', '', 0, 0];
    }));
  }
};

function volumeOf(w) { return Math.round(w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.w * s.r, 0), 0)); }
function replaceArr(a, b) { a.length = 0; b.forEach(x => a.push(x)); }
function replaceObj(o, n) { Object.keys(o).forEach(k => delete o[k]); Object.assign(o, n); }

Data.rebuild();
module.exports = Data;
