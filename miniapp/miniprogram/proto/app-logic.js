// 设计稿逻辑（logic.js，自动生成）之上的「真机」适配：
// 只替换原型里模拟的部分——登录、隐私授权、AI 调用、相机、网络状态、协议页、注销、云端同步。
// 界面与交互流程保持原型不变。
const Data = require('./data.js');
const Streak = require('./streak.js');
const Shim = require('../runtime/shims.js');
const account = require('../services/account');
const records = require('../services/records');
const { config } = require('../services/config');

// 启动时先用本机缓存的记录算好派生数据（离线也能看到自己的历史），登录后再以服务端为准刷新
const REC_CACHE = 'fit-records';
try { const c = wx.getStorageSync(REC_CACHE); if (c && c.workouts) { Data.setAll(c); Data.ready = true; } } catch (e) {}
let cacheT = null;
const cacheRecords = () => { clearTimeout(cacheT); cacheT = setTimeout(() => { try { wx.setStorageSync(REC_CACHE, { workouts: Data.workouts, meals: Data.meals, body: Data.body }); } catch (e) {} }, 500); };

// 本机标识：生成记录的客户端 ID（服务端按它去重）
const DEV = (() => {
  let d = '';
  try { d = wx.getStorageSync('fit-dev'); } catch (e) {}
  if (!d) { d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); try { wx.setStorageSync('fit-dev', d); } catch (e) {} }
  return d;
})();

const { Component, DEF_PROPS, SYS, PROG_SYS, CHAT_SYS, FEATS, PERSIST, refreshDates, dayCalc } = require('./logic.js');
// 云端快照只同步偏好设置（计划、目标、功能开关等）；训练、饮食、身体记录走正式接口
const RECORD_KEYS = ['sess', 'meals', 'mealId', 'body', 'supp', 'qc', 'wSets', 'wFin', 'wEx', 'wAI', 'day', 'bodyBase', 'report'];
const BODY_FIELDS = ['weight', 'bf', 'steps', 'sleep', 'cardio', 'waist', 'chest', 'arm', 'neck', 'hip'];

// 客户端发来的 system 提示词只用于识别场景；真正的系统提示词由服务端按场景拼接（后台可改，防篡改）
const KNOWN_SYS = [
  [PROG_SYS, 'progression'],
  [CHAT_SYS, 'chat'],
  ['你是营养估算助手。只输出JSON：{"protein":克数,"kcal":千卡}，按中国常见份量估算。', 'meal_text'],
  ['你是健身教练。用户在健身房，当前动作的器械被占了。', 'swap'],
  [' 只输出JSON数组，3项：', 'meal_rec']
];
function detectScene(messages) {
  const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
  const user = messages.filter(m => m.role === 'user').map(m => (typeof m.content === 'string' ? m.content : m.content.map(c => c.text || '').join(''))).join('\n');
  const hasImg = messages.some(m => Array.isArray(m.content) && m.content.some(c => c.type === 'image_url'));
  if (hasImg) return 'meal_photo';
  for (const [k, scene] of KNOWN_SYS) if (sys.indexOf(k.slice(0, 24)) >= 0) return scene;
  if (/写一份报告，严格分四段/.test(user)) return 'report';
  if (/逐个动作告诉我下次怎么进步/.test(user)) return 'workout_review';
  if (/拆出每样食物/.test(user)) return 'meal_voice';
  if (/^回复：连接成功$/.test(user.trim())) return 'ping';
  return sys.indexOf(SYS.slice(0, 20)) >= 0 ? 'coach' : 'general';
}
// system 里去掉已知模板后剩下的部分是用户资料等上下文，作为数据交给服务端
function contextOf(messages) {
  let sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
  [SYS, PROG_SYS, CHAT_SYS, ...KNOWN_SYS.map(k => k[0])].forEach(t => { sys = sys.split(t).join(''); });
  return sys.replace(/^[\s。．.]+|\s+$/g, '').slice(0, 1500);
}

const POLICY_KEY = 'fit-policy-ver';
const DS_URL = 'https://api.deepseek.com';
const DS_MODELS = ['deepseek-flash', 'deepseek-v4-pro'];

class AppLogic extends Component {
  constructor(props) {
    super(Object.assign({}, DEF_PROPS, props || {}));
    // 协议改版后要求重新同意
    let agreed = 0;
    try { agreed = Number(wx.getStorageSync(POLICY_KEY)) || 0; } catch (e) {}
    if (this.state.privacy && agreed < config.policyVersion) Object.assign(this.state, { privacy: false, screen: 'privacy', back: null });
    // 跨天：前一天的训练、饮食、状态清空，开始新的一天；再按真实记录刷新派生数据
    if (this.state.day !== Data.todayIso()) Object.assign(this.state, this.rollover(this.state));
    Object.assign(this.state, this.derived(this.state));
    // 打卡面板只在用户点开时显示，重新打开小程序时不保留
    this.state.ckForce = false;
    // 自带 Key 也只能用 DeepSeek：旧数据里的地址、模型统一纠正
    const a = this.state.api || {};
    if (!DS_MODELS.includes(a.model) || !/^https:\/\/api\.deepseek\.com\/?$/.test(a.url || '')) this.state.api = Object.assign({}, a, { url: DS_URL, model: DS_MODELS.includes(a.model) ? a.model : 'deepseek-flash' });
  }

  componentDidMount() {
    super.componentDidMount();
    this.flushStreakNote();
    wx.getNetworkType({ success: r => this.setState({ offline: r.networkType === 'none' }) });
    this._net = r => { this.setState({ offline: !r.isConnected }); if (r.isConnected) records.flush(); };
    wx.onNetworkStatusChange(this._net);
    if (this.state.privacy) this.afterConsent(false);
    this._dayT = setInterval(() => this.checkDay(), 60000);
  }

  // ── 跨天
  checkDay() {
    if (this.state.day === Data.todayIso()) return;
    refreshDates();
    Data.rebuild();
    this._snap = null;
    this.setState(st => Object.assign(this.rollover(st), this.derived(st)), () => this.flushStreakNote());
  }
  rollover(st) {
    const t = Data.todayIso(), y = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
    // 体重、围度、体脂沿用上一次（界面上显示，「同昨天」可直接确认），但只有今天确认或改过才算今天的记录
    const carry = {};
    ['weight', 'bf', 'waist', 'chest', 'arm'].forEach(k => { carry[k] = st.body ? st.body[k] : null; });
    const keep = (() => { const d = new Date(); d.setDate(d.getDate() - 14); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
    return {
      day: t, wSets: Array.from({ length: 12 }, () => []), wFin: false, wEx: 0, wW: null, wR: null, wRest: null, wAI: '', wu: {}, wuSkip: {}, nxDec: {}, feelAsk: false,
      meals: [], qc: {}, recs: null, report: null, undo: null, ckLater: false, ckForce: false,
      body: Object.assign({ water: 0, steps: null, sleep: null, cardio: null }, carry), bodyBase: carry,
      supp: { whey: false, creatine: false },
      ck: { done: false }, ckDays: (st.ckDays || []).filter(d => d >= keep),
      game: Object.assign({}, st.game, { prot: false, pain: [], painLvl: 0 }),
      dayIdx: dayCalc(st.sched.days, st.plan.length).idx
    };
  }

  /** 由真实记录推出来的状态：训练历史、计划里的「上次」、新用户阶段、连续完成周数 */
  derived(st) {
    const n = Data.workouts.length, keys = Object.keys(Data.HIST);
    Data.schedCount = (st.sched && st.sched.days.length) || 3;
    const tracked = st.hxTracked && st.hxTracked.length ? st.hxTracked : keys;
    return {
      sess: Data.sessList(),
      plan: st.plan.map(d => Object.assign({}, d, { ex: d.ex.map(e => Object.assign({}, e, { last: Data.lastOf(e) })) })),
      coldN: n < 3 ? n : null,
      hxTracked: tracked,
      hEx: tracked.includes(st.hEx) ? st.hEx : tracked[0] || st.hEx,
      game: this.settle(st)
    };
  }

  /**
   * 周结算：把上次结算后、本周之前的每一周按「训练次数 ≥ 计划次数」结算（保护卡规则见 streak.js）。
   * 只在记录已就绪（本机有缓存或已从服务端拉到）时结算，避免新装还没拉到记录就把连续周数结算掉。
   */
  settle(st) {
    const g = st.game || {};
    if (!Data.ready) return g;
    let base = g;
    if (!g.settled) { const ws = Data.weekStreak(); base = Object.assign({}, g, { weeks: Math.max(g.weeks | 0, ws.weeks), best: Math.max(g.best | 0, ws.best) }); }
    const rest = new Set(g.restWks || []);
    const r = Streak.catchUp(base, Data.thisMonday(), mon => ({ done: Data.weekCount(mon) >= Data.schedCount, rest: rest.has(mon) }));
    for (let i = r.events.length - 1; i >= 0; i--) { const m = Streak.messageOf(r.events[i]); if (m) { this._streakNote = m; break; } }
    return Object.assign({}, g, r.state, { restWks: [...rest].filter(m => m >= Streak.addDays(Data.thisMonday(), -56)) });
  }
  flushStreakNote() {
    const m = this._streakNote;
    if (!m) return;
    this._streakNote = null;
    setTimeout(() => this.note(m[0], m[1]), 600);
  }
  /** 练完自动打卡；休息周记下来（结算时不算这周） */
  trackCheckin() {
    const s = this.state, g = s.game || {}, mon = Data.thisMonday(), patch = {};
    if (s.wFin && s.ck && !s.ck.done) { patch.ck = { done: true }; patch.ckDays = [...(s.ckDays || []).filter(d => d !== s.day), s.day]; }
    if (g.paused && !(g.restWks || []).includes(mon)) patch.game = Object.assign({}, g, { restWks: [...(g.restWks || []), mon] });
    if (Object.keys(patch).length) this.setState(patch);
  }

  // ── 记录同步：比较前后状态，把变化写进同步队列（练完、补录、删训练、记 / 删饮食、身体数据）
  syncRecords() {
    const s = this.state, p = this._snap;
    this._snap = { wFin: s.wFin, sess: s.sess, meals: s.meals };
    this.syncBody();
    if (!p || !s.privacy) return;
    let changed = false;
    if (s.wFin && !p.wFin) {
      const w = this.workoutToday();
      if (w.exercises.length) { Data.upsertWorkout(w); records.saveWorkout(w); changed = true; }
    } else if (s.sess !== p.sess) {
      const cur = new Map(s.sess.map(x => [String(x.id), x]));
      Data.workouts.slice().forEach(w => {
        const x = cur.get(w.clientId);
        if (!x) { Data.removeWorkout(w.clientId); records.deleteWorkout(w.clientId); changed = true; return; }
        const keep = new Set(x.ex.map(e => e[0])), done = w.exercises.filter(e => e.sets.length);
        if (x.ex.length < done.length) {
          const nw = Object.assign({}, w, { exercises: done.filter(e => keep.has(e.name)) });
          if (nw.exercises.length) { Data.upsertWorkout(nw); records.saveWorkout(nw); } else { Data.removeWorkout(w.clientId); records.deleteWorkout(w.clientId); }
          changed = true;
        }
      });
      s.sess.forEach(x => {
        if (Data.workoutByCid(String(x.id))) return;
        const w = this.workoutFromSess(x); // 补录
        if (w) { Data.upsertWorkout(w); records.saveWorkout(w); changed = true; }
      });
    }
    if (s.meals !== p.meals) {
      const before = new Map(p.meals.map(m => [String(m.id), m])), now = new Set(s.meals.map(m => String(m.id)));
      p.meals.forEach(m => { if (!now.has(String(m.id))) { const cid = this.mealCid(m); Data.removeMeal(cid); records.deleteMeal(cid); } });
      s.meals.forEach(m => {
        const o = before.get(String(m.id));
        if (m.p == null || (o && o.p === m.p && o.kcal === m.kcal && o.text === m.text)) return;
        const dto = { clientId: this.mealCid(m), date: s.day, slot: m.slot, text: String(m.text).slice(0, 200), protein: clampInt(m.p, 0, 500), kcal: clampInt(m.kcal, 0, 10000), source: String(m.by || '').slice(0, 64) };
        Data.upsertMeal(dto);
        records.saveMeal(dto);
      });
    }
    cacheRecords();
    if (changed) this.setState(st => this.derived(st));
  }
  mealCid(m) { return typeof m.id === 'string' ? m.id : `${DEV}-m${m.id}`; }
  workoutToday() {
    const s = this.state, P = this.plan(), K = this.kcalOf();
    return {
      clientId: `${DEV}-${s.day}-p${s.dayIdx}`, date: s.day, dayName: P.day, planIndex: s.dayIdx, kcal: clampInt(K.kcal, 0, 5000), durationMin: clampInt(K.min, 0, 600),
      exercises: P.ex.map((e, i) => ({ name: e.name, lo: e.lo, hi: e.hi, big: !!e.big, sets: (s.wSets[i] || []).map(x => ({ w: x.w, r: x.r, f: x.f || '' })) })).filter(e => e.sets.length)
    };
  }
  /** 补录：原型里补录的每个动作是「重量 × 次数·次数」的文字，按计划还原成每一组 */
  workoutFromSess(x) {
    const d = Data.parseMD(x.d), pi = Math.max(0, this.state.plan.findIndex(p => p.day === x.t)), P = this.state.plan[pi];
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const exercises = x.ex.map(([name, v]) => {
      const e = P.ex.find(y => y.name === name) || { lo: 8, hi: 12, big: false }, m = /^([\d.]+|自重)\s*×\s*([\d·]+)$/.exec(String(v).trim());
      if (!m) return null;
      const w = m[1] === '自重' ? 0 : parseFloat(m[1]);
      return { name, lo: e.lo, hi: e.hi, big: !!e.big, sets: m[2].split('·').filter(Boolean).map(r => ({ w, r: parseInt(r, 10), f: '' })) };
    }).filter(Boolean);
    return exercises.length ? { clientId: `${DEV}-s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, date: iso, dayName: x.t, planIndex: pi, kcal: 0, durationMin: 0, exercises } : null;
  }
  /** 当天身体数据：只提交今天确认或改过的项（沿用的上次数值不算今天的测量）；越界的数值不提交 */
  syncBody() {
    const s = this.state;
    if (!s.privacy || !s.body) return;
    const base = s.bodyBase || {}, q = s.qc || {}, lim = (account.cachedBoot() || wx.getStorageSync('fit-boot') || {}).limits || {};
    const dto = { date: s.day, water: s.body.water || null, energy: q.energy != null ? q.energy : null, supp: s.supp || null, pain: (s.game.pain || []).length ? s.game.pain : null, painLevel: (s.game.pain || []).length ? s.game.painLvl || 0 : null };
    BODY_FIELDS.forEach(k => {
      let v = s.body[k];
      if (v == null || (v === base[k] && !(k === 'weight' && q.weight))) v = null;
      const r = lim['body.' + k];
      if (v != null && r && ((r.min != null && v < r.min) || (r.max != null && v > r.max))) v = null;
      dto[k] = v;
    });
    const key = JSON.stringify(dto), empty = BODY_FIELDS.every(k => dto[k] == null) && !dto.water && dto.energy == null && !dto.pain && !(dto.supp && Object.values(dto.supp).some(Boolean));
    if (key === this._bodyKey) return;
    this._bodyKey = key;
    if (empty && !Data.body.some(b => b.date === s.day)) return;
    clearTimeout(this._bodyT);
    this._bodyT = setTimeout(() => { Data.upsertBody(dto); records.saveBody(dto); cacheRecords(); }, 1500);
  }

  /** 登录后：先把本机没发出去的发完，再以服务端记录为准刷新 */
  async loadRecords() {
    try {
      const r = await records.loadAll();
      Data.setAll(r);
      Data.ready = true;
      cacheRecords();
      const t = Data.todayIso(), today = r.meals.filter(m => m.date === t), b = r.body.find(x => x.date === t);
      this._snap = null;
      this.setState(st => {
        const known = new Set(today.map(m => m.clientId));
        const local = st.meals.filter(m => !known.has(this.mealCid(m)));
        const patch = Object.assign(this.derived(st), {
          meals: [...today.map(m => ({ id: m.clientId, slot: m.slot, text: m.text, p: m.protein, kcal: m.kcal, by: m.source || '' })), ...local]
        });
        if (b) {
          const body = Object.assign({}, st.body);
          BODY_FIELDS.forEach(k => { if (b[k] != null) body[k] = Number(b[k]); });
          if (b.water != null) body.water = b.water;
          patch.body = body;
          if (b.supp) patch.supp = Object.assign({}, st.supp, b.supp);
          if (b.energy != null) patch.qc = Object.assign({}, st.qc, { energy: b.energy });
        }
        return patch;
      }, () => this.flushStreakNote());
    } catch (e) {
      console.warn('记录拉取失败，先用本机缓存', e);
    }
  }

  componentWillUnmount() {
    super.componentWillUnmount();
    if (this._net) wx.offNetworkStatusChange(this._net);
    clearInterval(this._dayT);
    clearTimeout(this._syncT);
  }

  componentDidUpdate() {
    super.componentDidUpdate();
    this.syncRecords();
    this.trackCheckin();
    // 已登录：变更后 20 秒合并推送一次云端快照
    if (this.state.user && this.state.user.logged && !this.state.offline) {
      clearTimeout(this._syncT);
      this._syncT = setTimeout(() => this.pushCloud(), 20000);
    }
  }

  // ── 同意隐私后：登录换 token、记录同意、拉启动配置
  async afterConsent(record) {
    try {
      if (record) {
        await account.agreePrivacy('basic');
        wx.setStorageSync(POLICY_KEY, config.policyVersion);
      } else await account.ensureLogin();
      const b = await account.bootstrap();
      wx.setStorageSync('fit-boot', b);
      if (b.aiDailyFree) Shim.setAiFree(b.aiDailyFree);
      if (b.props) this.props = Object.assign({}, this.props, b.props);
      // 后台远程关闭的功能：直接关掉，且用户不能在「功能开关」里再打开
      const off = Object.keys(b.features || {}).filter(k => b.features[k] === false);
      this.setState(st => ({ remoteFeat: b.features || {}, feat: Object.assign({}, st.feat, Object.fromEntries(off.map(k => [k, false]))) }));
      await this.loadRecords();
    } catch (e) {
      console.warn('启动配置获取失败，先用本地默认', e);
    }
  }

  // ── AI：内置走我们的后端（服务端限额、内容安全、提示词模板）；自带 Key 直连用户配置的服务商
  async aiRaw(messages) {
    if (this.state.offline) throw new Error('网络断开');
    if (this.aiBuiltin()) {
      const used = this.quotaUsed(), free = Shim.aiFree();
      if (used >= free) throw new Error(`今天的 ${free} 次免费额度用完了，明天 0 点恢复`);
      const scene = detectScene(messages), context = contextOf(messages);
      const msgs = [];
      for (const m of messages) {
        if (m.role === 'system') continue;
        if (typeof m.content === 'string') { msgs.push({ role: m.role, content: m.content }); continue; }
        const parts = [];
        for (const c of m.content) {
          if (c.type === 'image_url') parts.push({ type: 'image', fileId: (await account.uploadImage(c.image_url.url, 'ai')).id });
          else parts.push({ type: 'text', text: c.text || '' });
        }
        msgs.push({ role: m.role, content: parts });
      }
      if (context) msgs.unshift({ role: 'system', content: context });
      let r;
      try { r = await account.aiComplete(scene, msgs); } catch (e) { throw new Error(e && e.message ? e.message : '内置服务暂时连不上'); }
      this.setState({ quota: { day: new Date().toDateString(), used: Math.max(used + 1, free - r.remaining) } });
      return String(r.text).trim();
    }
    const { url, key, model } = this.state.api;
    if (!key) throw new Error('还没配置 API Key');
    if (!/^https:\/\/api\.deepseek\.com\/?$/i.test(url)) throw new Error('只支持 DeepSeek：https://api.deepseek.com');
    if (!DS_MODELS.includes(model)) throw new Error('模型只能是 ' + DS_MODELS.join(' / '));
    const fs = wx.getFileSystemManager();
    const body = messages.map(m => (typeof m.content === 'string' ? m : {
      role: m.role,
      content: m.content.map(c => (c.type === 'image_url' && !/^data:/.test(c.image_url.url) ? { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + fs.readFileSync(c.image_url.url, 'base64') } } : c))
    }));
    return new Promise((resolve, reject) => wx.request({
      url: url.replace(/\/+$/, '') + '/chat/completions', method: 'POST', timeout: 15000,
      header: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      data: { model, messages: body, temperature: 0.3, thinking: { type: 'disabled' }, stream: false },
      success: r => {
        if (r.statusCode !== 200) return reject(new Error('请求失败 HTTP ' + r.statusCode));
        try { resolve(String(r.data.choices[0].message.content).trim()); } catch (e) { reject(new Error('返回格式不对')); }
      },
      // 小程序只能访问后台登记过的域名；用户自填的地址不在白名单里会走到这里
      fail: e => reject(new Error(/domain|合法域名/.test(e.errMsg) ? '这个接口地址不在小程序允许的域名里' : '网络断开'))
    }));
  }

  // ── 拍照记餐：调用微信原生相机 / 相册（wx.chooseMedia），选好后直接进入原型的「上传 → AI 识别 → 结果」流程
  camOpen = nx => {
    this.capKill();
    this.setState({ mealSlot: nx });
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'], camera: 'back',
      success: r => {
        const img = Shim.persistImage(r.tempFiles[0].tempFilePath);
        this.setState({ cam: { stage: 'upload', img, up: 0 } }, () => this.camUpload(img));
      },
      fail: e => { if (!/cancel/.test((e && e.errMsg) || '')) this.note('打不开相机', '请在设置里允许使用相机'); }
    });
  };

  // 页面内相机预览已不再使用（保留以防原型状态里残留 shoot 阶段）
  camShot = () => {
    this.cap('cam', { flash: Date.now() });
    wx.createCameraContext().takePhoto({
      quality: 'normal',
      success: r => setTimeout(() => this.camUpload(Shim.persistImage(r.tempImagePath)), 260),
      fail: () => setTimeout(() => this.camUpload(null), 260)
    });
  };

  // ── 语音记餐：小程序里没有浏览器语音识别，暂时改为打字（原型的演示模式会自动填示例文字，不能用于真实记录）
  vcOpen = nx => {
    this.capKill();
    this.setState({ mealSlot: nx, mealSheet: true, recs: null });
    this.note('语音输入暂未开放', '先打字记录');
  };

  // ── 拍本周身体照片：存在本机（不上传），按今天的日期放进对比列表
  phShoot = () => {
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'],
      success: r => {
        // 与设计稿的图片位编号一致：posture-front-{「M/D」去掉斜杠补足 4 位}
        const d = new Date(), id = `posture-front-${`${d.getMonth() + 1}/${d.getDate()}`.replace('/', '').padStart(4, '0')}`;
        Shim.setSlot(id, Shim.persistImage(r.tempFiles[0].tempFilePath));
        this.setState(st => ({ supp: Object.assign({}, st.supp, { photo: true }) }));
        this.note('已保存', '照片只存在这台手机里');
      }
    });
  };

  // ── 体检报告：原型里是示例解析结果。真实解析（单独授权 + 服务端解析）上线前不展示假数据
  hlLoad = () => { this.note('体检报告', '解析功能即将开放'); };

  // ── 云端快照
  async pushCloud() {
    try {
      const keep = {};
      PERSIST.filter(k => !RECORD_KEYS.includes(k)).forEach(k => { keep[k] = this.state[k]; });
      keep.api = Object.assign({}, keep.api, { key: '' });
      await account.pushSnapshot(1, JSON.stringify(keep));
    } catch (e) { console.warn('云端同步失败，下次再试', e); }
  }
  /** 换手机 / 重装：本机还没完成引导时，自动恢复云端保存的偏好（计划、目标、功能开关…） */
  async pullCloud() {
    const snap = await account.pullSnapshot();
    if (!snap || !snap.data || this.state.onboarded) return false;
    const j = JSON.parse(snap.data);
    RECORD_KEYS.forEach(k => delete j[k]);
    j.api = Object.assign({}, j.api, { key: this.state.api.key });
    this.setState(st => Object.assign({}, j, this.derived(Object.assign({}, st, j)), { screen: 'me', back: null }));
    return true;
  }

  openDoc(kind) {
    const b = account.cachedBoot(), url = b && b.docs ? b.docs[kind] : '';
    if (!url) { this.note(kind === 'privacy' ? '隐私政策' : '用户协议', '联网后可查看'); return; }
    wx.navigateTo({ url: '/pages/doc/doc?url=' + encodeURIComponent(url) });
  }

  /**
   * 打卡（改版）：不自动弹面板，点卡片才打开；记任意一项状态或练完训练都算今天已打卡；
   * 只显示「本周已打卡 N 天」，连续记录以周为主（见 streak.js）。
   */
  ckVals(R) {
    const s = this.state, g = Object.assign({}, s.game, Streak.normalize(s.game)), ck = s.ck || {}, q = s.qc || {};
    const home = s.screen === 'home' && !!s.privacy && !!s.onboarded, rest = dayCalc(s.sched.days, s.plan.length).rest;
    const rows = R.ckRows || [], nSt = rows.filter(r => r.done).length, ok = nSt > 0, full = nSt === rows.length;
    const nWk = Data.ckThisWeek(s.ckDays), goal = s.sched.days.length, wkDone = Data.weekCount(Data.thisMonday()), remain = Math.max(0, goal - wkDone);
    const tired = q.energy === 0 || (q.sleep != null && s.body.sleep <= 6);
    const aiFull = rest ? '休息日：AI 会参考睡眠和身体状态，安排下次训练的重量。' : tired ? '今天状态一般：AI 会把加重改成保持，组间多休息 30 秒。' : '状态不错：今天按计划加重。';
    const y = Streak.nextCardIn(g.weeks, g.cards);
    Object.assign(R, {
      ckSheetOn: home && !!s.ckForce,
      ckCardOn: home && !ck.done && !s.ckForce,
      ckCardT: rest ? '休息日 · 记一下状态也算打卡' : '今天怎么样？',
      ckCardSub: `本周已打卡 ${nWk} 天 · 记一下状态，或练完自动打卡`,
      ckDoneOn: home && !!ck.done,
      ckStreak: `本周已打卡 ${nWk} 天`,
      ckStreakDone: `今天已打卡 · 本周 ${nWk} 天`,
      ckAi: !ok ? '记任意一项就能打卡。三项都记，AI 会按今天的状态调整重量。' : !full ? '已经可以打卡。再补齐另外几项，AI 会按今天的状态调整重量。' : aiFull,
      ckAiFg: ok ? 'var(--color-accent-200)' : 'var(--color-neutral-400)',
      ckBtn: ck.done ? '保存修改' : ok ? '打卡' : '先记一项状态',
      ckBtnBg: ok || ck.done ? 'var(--color-accent)' : 'var(--color-neutral-800)', ckBtnFg: ok || ck.done ? 'var(--color-on-accent)' : 'var(--color-neutral-400)',
      ckReward: ck.done ? '修改状态不影响打卡' : '打卡 +20 积分',
      ckOpen: () => this.setState({ ckForce: true }),
      ckUndo: () => this.setState({ ckForce: true }),
      ckLaterGo: () => { this.setState({ ckForce: false }); this.note('好的', '练完训练会自动打卡，状态随时补上就行'); },
      ckMealGo: () => this.setState({ ckForce: false }, () => this.go('diet', 'home')),
      ckGo: () => {
        if (ck.done) { this.setState({ ckForce: false }); this.note('已保存', '状态已更新'); return; }
        if (!ok) { this.note('还差一点', '睡眠、精神、身体任选一项就行'); return; }
        const days = [...(s.ckDays || []).filter(d => d !== s.day), s.day];
        this.setState({ ck: { done: true }, ckDays: days, ckForce: false });
        Shim.cheer();
        const mile = g.paused ? '休息周 · 不影响连续周数' : remain ? `本周再练 ${remain} 次，连续就到 ${g.weeks + 1} 周` : `本周计划已完成，连续就到 ${g.weeks + 1} 周`;
        this.award(20, '', {
          rocket: true, title: '打卡成功！', num: `${wkDone} / ${goal}`, unit: '本周训练', sub: ok && !full ? '状态已记下，补齐另外几项，AI 调整得更准。' : aiFull,
          chip: '+20 积分', week: Data.ckWeek(days),
          mile: { l: mile, v: `连续 ${g.weeks} 周`, pct: goal ? Math.min(100, Math.round(wkDone / goal * 100)) : 100 }
        });
      },
      hStreak: g.paused ? `休息周 · 不影响连续周数 · 保护卡 ${g.cards} 张` : `连续 ${g.weeks} 周按计划完成 · 保护卡 ${g.cards} 张` + (y ? ` · 再 ${y} 周送 1 张` : '')
    });
  }

  renderVals() {
    const R = super.renderVals(), s = this.state, rf = s.remoteFeat || {};
    this.ckVals(R);
    R.featList = (R.featList || []).map((f, i) => (rf[FEATS[i][0]] === false ? Object.assign({}, f, { t: '维护中', tog: () => this.note(f.l, '暂未开放') }) : f));

    const agree = R.pvAgree;
    R.pvAgree = () => { agree(); this.afterConsent(true); };
    R.pvExit = () => wx.exitMiniProgram({ fail: () => this.note('已退出', '') });
    R.pvDoc = () => this.openDoc('privacy');
    R.acctRows = (R.acctRows || []).map(r => {
      if (r.l === '隐私政策') return Object.assign({}, r, { go: () => this.openDoc('privacy') });
      if (r.l === '用户协议') return Object.assign({}, r, { go: () => this.openDoc('terms') });
      if (r.l === '撤回隐私授权') return Object.assign({}, r, { go: () => { account.revokePrivacy('basic').catch(() => {}); wx.removeStorageSync(POLICY_KEY); r.go(); } });
      if (r.l === '退出登录') return Object.assign({}, r, { go: () => { account.logout(); r.go(); } });
      if (r.l === '注销账号') return Object.assign({}, r, {
        go: () => wx.showModal({
          title: '注销账号', content: '提交后 7 天内登录可撤销；7 天后永久删除云端全部数据，无法恢复。', confirmText: '确认注销', confirmColor: '#e5484d',
          success: m => { if (m.confirm) account.requestDeletion().then(() => r.go(), e => this.note('提交失败', e.message || '请稍后再试')); }
        })
      });
      return r;
    });
    if (s.cam) R.resRetry = () => this.camOpen(s.mealSlot);
    // 「照搬昨天 / 常吃」：没有历史记录时不显示空条目
    R.dFav = (R.dFav || []).filter(x => x.t);
    if (!R.dqSameSub) R.dqSame = () => this.note('还没有可以照搬的记录', '先拍照或手动记一次');
    R.uLogin = () => {
      if (s.loginBusy) return;
      this.setState({ loginBusy: true });
      account.silentLogin()
        .then(() => this.pullCloud().catch(() => false))
        .then(restored => {
          this.setState(st => ({ loginBusy: false, user: Object.assign({}, st.user, { logged: true }) }));
          this.note('登录成功', restored ? '已恢复云端记录' : '设置一下头像和昵称');
          if (!restored) this.pushCloud();
        })
        .catch(e => { this.setState({ loginBusy: false }); this.note('登录失败', e.message || '请稍后再试'); });
    };
    const nick = R.uOnNick, av = R.uOnAvatar;
    R.uOnNick = ev => { nick(ev); clearTimeout(this._nickT); this._nickT = setTimeout(() => account.saveProfile({ nickname: ev.target.value }).catch(e => this.note('昵称没保存', e.message || '')), 1200); };
    R.uOnAvatar = ev => { const f = ev.target.files && ev.target.files[0]; av(ev); if (f) account.saveProfile({ avatarPath: f.path }).catch(e => this.note('头像没保存', e.message || '')); };
    return R;
  }
}

const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));

module.exports = { AppLogic, DEV };
