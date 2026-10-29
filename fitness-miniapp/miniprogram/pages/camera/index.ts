// 小程序内拍照：页面里直接取景（<camera>），点快门就拍，不跳系统相机；也可以从相册选。
// 由 utils/device.ts 的 pickImages 打开：拍好 / 选好后通过 eventChannel 发 done(路径数组)，没拍就返回发 cancel。
// count > 1 时可以连拍几张（如体检报告多页），点「完成」一起返回。
// save=1 时拍下的照片同时存到手机相册（只存拍的，不存从相册选的）。
import { saveToAlbum } from '../../utils/device';

let cam: WechatMiniprogram.CameraContext | null = null;

Page({
  data: { save: false, count: 1, title: '拍照', shots: [] as string[], front: false, flash: 'off' as 'off' | 'torch', denied: false, busy: false, statusBar: 20, navHeight: 44, capsuleSpace: 96 },
  done: false,

  onLoad(q: Record<string, string | undefined>) {
    const count = Math.max(1, Math.min(9, Number(q.count) || 1));
    // 顶栏按微信胶囊按钮的位置排（和 components/nav-bar 同一算法），避免按钮被胶囊盖住
    let statusBar = 20, navHeight = 44, capsuleSpace = 96;
    try {
      const win = wx.getWindowInfo(), menu = wx.getMenuButtonBoundingClientRect();
      statusBar = win.statusBarHeight || 20;
      if (menu && menu.top) navHeight = (menu.top - statusBar) * 2 + menu.height;
      if (menu && menu.left) capsuleSpace = win.windowWidth - menu.left + 8;
    } catch (e) { /* 用默认值 */ }
    this.setData({ count, title: decodeURIComponent(q.title || '') || '拍照', front: q.front === '1', save: q.save === '1', statusBar, navHeight, capsuleSpace });
  },
  onReady() { cam = wx.createCameraContext(); },
  onUnload() {
    cam = null;
    if (!this.done) this.channel('cancel');
  },
  channel(ev: 'done' | 'cancel', paths?: string[]) {
    this.done = true;
    try { (this as any).getOpenerEventChannel().emit(ev, paths || []); } catch (e) { /* 不是从 pickImages 打开的 */ }
  },
  finish(paths: string[]) {
    this.channel('done', paths);
    wx.navigateBack({ fail() { /* 已经不在栈里 */ } });
  },

  onShoot() {
    if (!cam || this.data.busy || this.data.denied) return;
    this.setData({ busy: true });
    cam.takePhoto({
      quality: 'high',
      success: r => {
        if (this.data.save) saveToAlbum(r.tempImagePath, true);
        const shots = [...this.data.shots, r.tempImagePath];
        if (this.data.count === 1 || shots.length >= this.data.count) { this.finish(shots); return; }
        this.setData({ shots, busy: false });
      },
      fail: e => {
        this.setData({ busy: false });
        wx.showToast({ title: /auth|deny/i.test(e.errMsg || '') ? '没有相机权限' : '没拍成，再试一次', icon: 'none' });
      }
    });
  },
  onAlbum() {
    const left = this.data.count - this.data.shots.length;
    wx.chooseMedia({
      count: Math.max(1, left), mediaType: ['image'], sourceType: ['album'], sizeType: ['compressed'],
      success: r => this.finish([...this.data.shots, ...r.tempFiles.map(f => f.tempFilePath)]),
      fail: e => {
        const m = (e && e.errMsg) || '';
        if (/cancel/i.test(m)) return;
        wx.showModal({ title: '打不开相册', content: /not declared/i.test(m) ? '小程序的隐私保护指引还没声明「选中的照片或视频信息」，开发者补上后即可使用。' : (m.replace(/^chooseMedia:fail\s*/, '') || '请稍后再试'), showCancel: false });
      }
    });
  },
  onFlip() { this.setData({ front: !this.data.front, flash: 'off' }); },
  onFlash() { this.setData({ flash: this.data.flash === 'off' ? 'torch' : 'off' }); },
  onDone() { if (this.data.shots.length) this.finish(this.data.shots); },
  onDel(e: WechatMiniprogram.TouchEvent) {
    const i = Number(e.currentTarget.dataset.i);
    this.setData({ shots: this.data.shots.filter((_, k) => k !== i) });
  },
  onClose() { wx.navigateBack({ fail() { /* 无上一页 */ } }); },

  /** 相机打不开：多数是没给相机权限（或隐私指引没声明「摄像头」） */
  onCamError(e: WechatMiniprogram.CustomEvent) {
    const m = String((e.detail && (e.detail as any).errMsg) || '');
    console.warn('camera 错误', m);
    this.setData({ denied: true });
    if (/not declared/i.test(m)) {
      wx.showModal({ title: '相机暂时不可用', content: '小程序的隐私保护指引还没声明「访问你的摄像头」，开发者补上后即可使用。可以先从相册选。', showCancel: false });
      return;
    }
    wx.showModal({
      title: '需要相机权限', content: '拍饭菜、体检报告和身体照片要用到相机。去设置里打开「摄像头」，或先从相册选。', confirmText: '去设置', cancelText: '从相册选',
      success: x => {
        if (x.confirm) wx.openSetting({ success: s => { if (s.authSetting['scope.camera']) this.setData({ denied: false }); } });
        else this.onAlbum();
      }
    });
  },
  onRetry() { this.setData({ denied: false }); }
});
