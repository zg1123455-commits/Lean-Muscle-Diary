// 设计稿逻辑（logic.js，自动生成）之上的「真机」适配：
// 只替换原型里模拟的部分——登录、隐私授权、AI 调用、相机、网络状态、协议页、注销、云端同步。
// 界面与交互流程保持原型不变。
const { Component, DEF_PROPS, SYS, PROG_SYS, CHAT_SYS, FEATS, PERSIST } = require('./logic.js');
const Shim = require('../runtime/shims.js');
const account = require('../services/account');
const { config } = require('../services/config');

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
    // 自带 Key 也只能用 DeepSeek：旧数据里的地址、模型统一纠正
    const a = this.state.api || {};
    if (!DS_MODELS.includes(a.model) || !/^https:\/\/api\.deepseek\.com\/?$/.test(a.url || '')) this.state.api = Object.assign({}, a, { url: DS_URL, model: DS_MODELS.includes(a.model) ? a.model : 'deepseek-flash' });
  }

  componentDidMount() {
    super.componentDidMount();
    wx.getNetworkType({ success: r => this.setState({ offline: r.networkType === 'none' }) });
    this._net = r => this.setState({ offline: !r.isConnected });
    wx.onNetworkStatusChange(this._net);
    if (this.state.privacy) this.afterConsent(false);
  }

  componentWillUnmount() {
    super.componentWillUnmount();
    if (this._net) wx.offNetworkStatusChange(this._net);
    clearTimeout(this._syncT);
  }

  componentDidUpdate() {
    super.componentDidUpdate();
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

  // ── 体检报告：原型里是示例解析结果。真实解析（单独授权 + 服务端解析）上线前不展示假数据
  hlLoad = () => { this.note('体检报告', '解析功能即将开放'); };

  // ── 云端快照
  async pushCloud() {
    try {
      const keep = {};
      PERSIST.forEach(k => { keep[k] = this.state[k]; });
      keep.api = Object.assign({}, keep.api, { key: '' });
      await account.pushSnapshot(1, JSON.stringify(keep));
    } catch (e) { console.warn('云端同步失败，下次再试', e); }
  }
  async pullCloud() {
    const snap = await account.pullSnapshot();
    if (!snap || !snap.data) return false;
    const j = JSON.parse(snap.data);
    return new Promise(resolve => wx.showModal({
      title: '发现云端记录', content: `云端有 ${(j.sess || []).length} 次训练记录，要恢复到这台手机吗？本机现有记录会被替换。`,
      confirmText: '恢复', cancelText: '保留本机',
      success: r => {
        if (r.confirm) { j.api = Object.assign({}, j.api, { key: this.state.api.key }); this.setState(Object.assign({}, j, { screen: 'me', back: null })); resolve(true); } else resolve(false);
      }
    }));
  }

  openDoc(kind) {
    const b = account.cachedBoot(), url = b && b.docs ? b.docs[kind] : '';
    if (!url) { this.note(kind === 'privacy' ? '隐私政策' : '用户协议', '联网后可查看'); return; }
    wx.navigateTo({ url: '/pages/doc/doc?url=' + encodeURIComponent(url) });
  }

  renderVals() {
    const R = super.renderVals(), s = this.state, rf = s.remoteFeat || {};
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

module.exports = { AppLogic };
