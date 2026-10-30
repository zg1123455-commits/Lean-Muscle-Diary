// 手机能力：振动、音效、拍照 / 选图、图片保存到本机、导出文件
const prefs = { vibrate: true, sound: true };

/**
 * 振动反馈，只用在训练中（训练页、训练页的数字键盘、组间休息到点）；其他页面点按不振动。只用短振动，按操作的分量分四档：
 *   faint  微弱：加减重量 / 次数、数字键、选感受
 *   soft   中弱：跳过、下一个动作、确认数字、删除 / 撤销、热身完成
 *   firm   中强：完成一组
 *   strong 强：完成训练、组间休息到点（重 + 中两下，间隔 110ms）
 */
export type HapticLevel = 'faint' | 'soft' | 'firm' | 'strong';
const HAPTIC_PATTERN: Record<HapticLevel, ('light' | 'medium' | 'heavy')[]> = {
  faint: ['light'], soft: ['medium'], firm: ['heavy'], strong: ['heavy', 'medium']
};
let lastHapticAt = 0;
export function haptic(level: HapticLevel): void {
  if (!prefs.vibrate) return;
  // 连续快速点击（如连按加减）时 60ms 内只振一次，避免叠成一串
  const now = Date.now();
  if (now - lastHapticAt < 60) return;
  lastHapticAt = now;
  HAPTIC_PATTERN[level].forEach((type, i) => setTimeout(() => wx.vibrateShort({ type, fail() {} }), i * 110));
}

let audio: WechatMiniprogram.InnerAudioContext | null = null;
/** 庆祝音效（火箭升空 + 和弦）；buzz = 同时振动（只有完成训练时） */
export function playCheer(buzz = false): void {
  if (buzz) haptic('strong');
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
 * 拍照或从相册选图，返回临时路径：打开小程序内的相机页（pages/camera，页面里直接取景拍照，也能从相册选）。
 * 用户没拍就返回时 reject('cancel')（调用方忽略即可）；相机 / 相册打不开的原因在相机页里当场说明。
 * title：相机页顶部的提示，如「拍这一餐」；front：默认用前置摄像头（身体照片）；save：拍下的照片同时存到手机相册（饭菜照片）
 */
export function pickImages(count = 1, opt: { title?: string; front?: boolean; save?: boolean } = {}): Promise<string[]> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (paths: string[] | null) => {
      if (settled) return;
      settled = true;
      if (paths && paths.length) resolve(paths); else reject(new Error('cancel'));
    };
    wx.navigateTo({
      url: `/pages/camera/index?count=${count}&title=${encodeURIComponent(opt.title || '')}${opt.front ? '&front=1' : ''}${opt.save ? '&save=1' : ''}`,
      events: { done: (p: string[]) => settle(p), cancel: () => settle(null) },
      fail: e => { wx.showToast({ title: '打不开相机', icon: 'none' }); settled = true; reject(new Error((e && e.errMsg) || 'navigate fail')); }
    });
  });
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

/**
 * 保存图片到手机相册（只写入，不读取相册）。返回是否保存成功。
 * quiet：自动保存时用，失败不弹窗（拒绝过授权就不再打扰）；手动下载时会说明原因、引导去设置
 */
export function saveToAlbum(path: string, quiet = false): Promise<boolean> {
  return new Promise(resolve => wx.saveImageToPhotosAlbum({
    filePath: path,
    success: () => resolve(true),
    fail: e => {
      const m = (e && e.errMsg) || '';
      console.warn('保存到相册失败', m);
      if (!quiet && !/cancel/i.test(m)) {
        if (/not declared/i.test(m)) wx.showModal({ title: '暂时不能保存', content: '小程序的隐私保护指引还没声明「相册（仅写入）」，开发者补上后即可使用。', showCancel: false });
        else if (/auth|deny/i.test(m)) wx.showModal({ title: '需要相册权限', content: '保存照片要用到「添加到相册」权限，去设置里打开后再试。', confirmText: '去设置', success: x => { if (x.confirm) wx.openSetting({}); } });
        else wx.showToast({ title: '没保存成功', icon: 'none' });
      }
      resolve(false);
    }
  }));
}
