// 设计稿逻辑里用到的浏览器 API，在小程序里的对应实现。
// 只覆盖逻辑真正用到的部分；未覆盖的调用会在控制台报出来，方便补齐。
const { React, DCLogic } = require('./dc.js');
require('./polyfills.js');

// ── 本地存储：localStorage → wx storage（写入合并，避免计时器每秒同步写盘）
const pendingWrites = {};
let writeTimer = null;
const localStorage = {
  getItem(k) {
    if (k in pendingWrites) return pendingWrites[k];
    try { const v = wx.getStorageSync(k); return v === '' ? null : v; } catch (e) { return null; }
  },
  setItem(k, v) {
    pendingWrites[k] = String(v);
    if (writeTimer) return;
    writeTimer = setTimeout(flushStorage, 800);
  },
  removeItem(k) { delete pendingWrites[k]; try { wx.removeStorageSync(k); } catch (e) {} }
};
function flushStorage() {
  writeTimer = null;
  Object.keys(pendingWrites).forEach(k => {
    try { wx.setStorageSync(k, pendingWrites[k]); } catch (e) { console.error('本地保存失败', e); }
    delete pendingWrites[k];
  });
}

// ── 振动：navigator.vibrate(ms | pattern) → wx.vibrateShort / vibrateLong
const prefs = { vibrate: true, sound: true };
const navigator = {
  vibrate(p) {
    if (!prefs.vibrate) return true;
    const list = Array.isArray(p) ? p : [p];
    const total = list.filter((_, i) => i % 2 === 0).reduce((a, x) => a + (x || 0), 0);
    let t = 0;
    list.forEach((ms, i) => {
      if (i % 2) { t += ms; return; }
      setTimeout(() => (ms >= 120 ? wx.vibrateLong({ fail() {} }) : wx.vibrateShort({ type: ms >= 40 ? 'heavy' : 'light', fail() {} })), t);
      t += ms;
    });
    return total > 0;
  },
  mediaDevices: null
};

// 原型用 Web Audio 合成的「火箭升空 + 和弦」音效，构建期渲染成 assets/cheer.wav
let audio = null;
function cheer() {
  navigator.vibrate([30, 40, 30, 40, 160]);
  if (!prefs.sound) return;
  try {
    if (!audio) { audio = wx.createInnerAudioContext({ useWebAudioImplement: true }); audio.src = '/assets/cheer.wav'; audio.obeyMuteSwitch = true; }
    audio.stop();
    audio.play();
  } catch (e) {}
}

// ── 文件导出：写到用户目录，再用「发送给朋友 / 保存到文件」分享出去
function download(name, text, type) {
  const fs = wx.getFileSystemManager(), filePath = `${wx.env.USER_DATA_PATH}/${name}`;
  try {
    fs.writeFileSync(filePath, text, 'utf8');
    wx.shareFileMessage({ filePath, fileName: name, fail(e) { if (!/cancel/.test(e.errMsg || '')) wx.showToast({ title: '导出失败，请重试', icon: 'none' }); } });
  } catch (e) {
    wx.showToast({ title: '导出失败', icon: 'none' });
  }
}

// ── 选择的文件：统一包装成浏览器 File 的样子（name / size / type / text()）
function wrapFile({ path, name, size, type }) {
  return {
    path, name: name || path.split('/').pop(), size: size || 0, type: type || '',
    text() {
      return new Promise((resolve, reject) => wx.getFileSystemManager().readFile({ filePath: path, encoding: 'utf8', success: r => resolve(r.data), fail: reject }));
    }
  };
}

// 图片持久化到用户目录（临时路径会被系统清理）
function persistImage(tmp) {
  const fs = wx.getFileSystemManager(), ext = (/\.(\w+)$/.exec(tmp) || [, 'jpg'])[1];
  const dst = `${wx.env.USER_DATA_PATH}/img_${Date.now()}_${Math.floor(Math.random() * 1e4)}.${ext}`;
  try { fs.copyFileSync(tmp, dst); return dst; } catch (e) { return tmp; }
}

// FileReader.readAsDataURL：小程序里图片直接用本地路径展示和上传，不转 base64
class FileReader {
  readAsDataURL(file) {
    setTimeout(() => {
      this.result = /^image\//.test(file.type) || /\.(jpe?g|png|gif|webp|heic)$/i.test(file.path) ? persistImage(file.path) : file.path;
      if (this.onload) this.onload({ target: this });
    }, 0);
  }
  readAsText(file) {
    file.text().then(t => { this.result = t; if (this.onload) this.onload({ target: this }); }, e => { if (this.onerror) this.onerror(e); });
  }
}

const requestAnimationFrame = fn => setTimeout(() => fn(Date.now()), 16);
const cancelAnimationFrame = id => clearTimeout(id);

// 相机预览、录音声波：逻辑里是 React 类组件，这里换成带 vtype 的占位，由 <vnode> 渲染成原生组件
class CamView extends React.Component {}
CamView.prototype.vtype = 'cam';
class Wave extends React.Component {}
Wave.prototype.vtype = 'wave';

// 图片位（身体照片等）由页面持有；逻辑层通过这里写入
let slotSetter = null;
const setSlot = (id, path) => { if (slotSetter) slotSetter(id, path); };
const onSlot = fn => { slotSetter = fn; };

// 后台配置的每日免费 AI 次数（启动时写入），默认与原型一致
let aiFreeN = 20;
const aiFree = () => aiFreeN;
const setAiFree = n => { if (n > 0) aiFreeN = n; };

const window = { claude: null, AudioContext: null, webkitAudioContext: null, SpeechRecognition: null, webkitSpeechRecognition: null };
const document = {
  createElement() { throw new Error('小程序里没有 DOM'); },
  body: { appendChild() {} }
};

module.exports = {
  React, DCLogic, localStorage, navigator, window, document, FileReader, requestAnimationFrame, cancelAnimationFrame,
  cheer, download, wrapFile, persistImage, flushStorage, prefs, CamView, Wave, aiFree, setAiFree, setSlot, onSlot
};
