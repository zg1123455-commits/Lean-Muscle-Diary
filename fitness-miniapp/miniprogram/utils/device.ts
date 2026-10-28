// 手机能力：振动、音效、拍照 / 选图、图片保存到本机、导出文件
const prefs = { vibrate: true, sound: true };

/** 振动：数组是「振动, 停, 振动…」毫秒，≥120ms 用长振动 */
export function vibrate(pattern: number | number[]): void {
  if (!prefs.vibrate) return;
  const list = Array.isArray(pattern) ? pattern : [pattern];
  let t = 0;
  list.forEach((ms, i) => {
    if (i % 2) { t += ms; return; }
    setTimeout(() => (ms >= 120 ? wx.vibrateLong({ fail() {} }) : wx.vibrateShort({ type: ms >= 40 ? 'heavy' : 'light', fail() {} })), t);
    t += ms;
  });
}

let audio: WechatMiniprogram.InnerAudioContext | null = null;
/** 庆祝音效（火箭升空 + 和弦）+ 振动 */
export function cheer(): void {
  vibrate([30, 40, 30, 40, 160]);
  if (!prefs.sound) return;
  try {
    if (!audio) {
      audio = wx.createInnerAudioContext({ useWebAudioImplement: true });
      audio.src = '/assets/cheer.wav';
      audio.obeyMuteSwitch = true;
    }
    audio.stop();
    audio.play();
  } catch (e) { /* 没有声音不影响使用 */ }
}

/**
 * 拍照或从相册选图，返回临时路径。用户取消时 reject('cancel')（调用方忽略即可）；
 * 其他失败当场说明原因：没给相机 / 相册权限 → 引导去设置打开；没同意隐私保护指引 → 提示先同意；其他 → 显示微信给的原因
 */
export function pickImages(count = 1): Promise<string[]> {
  return new Promise((resolve, reject) => wx.chooseMedia({
    count, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'], camera: 'back',
    success: r => resolve(r.tempFiles.map(f => f.tempFilePath)),
    fail: e => {
      const m = (e && e.errMsg) || '';
      if (/cancel/i.test(m)) { reject(new Error('cancel')); return; }
      console.warn('chooseMedia 失败', m);
      if (/auth|deny|permission|authorize/i.test(m) && !/privacy/i.test(m)) {
        wx.showModal({
          title: '需要相机和相册权限', content: '拍饭菜、体检报告和身体照片要用到相机和相册。去设置里打开后再试。', confirmText: '去设置',
          success: x => { if (x.confirm) wx.openSetting({}); }
        });
      } else if (/not declared/i.test(m)) {
        // 开发者的问题：小程序后台的隐私保护指引里没声明「选中的照片或视频信息」（或还没生效）
        wx.showModal({ title: '拍照功能暂时不可用', content: '小程序的隐私保护指引还没声明「选中的照片或视频信息」，开发者补上后即可使用。', showCancel: false });
      } else if (/privacy/i.test(m)) {
        wx.showModal({ title: '还没同意隐私保护指引', content: '同意《小程序隐私保护指引》后才能拍照和选图。', showCancel: false });
      } else {
        wx.showModal({ title: '打不开相机', content: m.replace(/^chooseMedia:fail\s*/, '') || '请稍后再试', showCancel: false });
      }
      reject(new Error(m));
    }
  }));
}

/** 选择的图片是临时路径，会被系统清理；拷到用户目录长期保存 */
export function persistImage(tmp: string): string {
  const fs = wx.getFileSystemManager(), ext = (/\.(\w+)$/.exec(tmp) || [, 'jpg'])[1];
  const dst = `${wx.env.USER_DATA_PATH}/img_${Date.now()}_${Math.floor(Math.random() * 1e4)}.${ext}`;
  try { fs.copyFileSync(tmp, dst); return dst; } catch (e) { return tmp; }
}

/** 导出文件：写到用户目录，再用「发送给朋友 / 保存到文件」分享出去 */
export function exportFile(name: string, text: string): void {
  const fs = wx.getFileSystemManager(), filePath = `${wx.env.USER_DATA_PATH}/${name}`;
  try {
    fs.writeFileSync(filePath, text, 'utf8');
    wx.shareFileMessage({ filePath, fileName: name, fail(e) { if (!/cancel/.test(e.errMsg || '')) wx.showToast({ title: '导出失败，请重试', icon: 'none' }); } });
  } catch (e) {
    wx.showToast({ title: '导出失败', icon: 'none' });
  }
}

/** 本机身体照片（不上传）：图片位 ID → 本地路径 */
const PHOTO_KEY = 'fit-slots';
export function getPhotos(): Record<string, string> {
  try { return wx.getStorageSync(PHOTO_KEY) || {}; } catch (e) { return {}; }
}
export function savePhoto(id: string, path: string): void {
  const all = getPhotos();
  all[id] = path;
  try { wx.setStorageSync(PHOTO_KEY, all); } catch (e) { /* 存不下时这张照片只在本次可见 */ }
}
