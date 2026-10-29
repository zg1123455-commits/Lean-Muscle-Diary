// 按住说话：微信官方「同声传译」插件（WechatSI）把语音转成文字。录音只在插件里识别，不保存、不上传开发者服务器。
// 需要：小程序后台「设置 → 第三方设置 → 插件管理」添加「微信同声传译」，再在 app.json 加
//   "plugins": { "WechatSI": { "version": "<后台显示的版本>", "provider": "wx069ba97219f66d99" } }
// （插件没授权时声明它会让整个小程序编译失败，所以先不声明；没声明时按住说话提示用键盘语音输入）。隐私保护指引要声明「访问你的麦克风」和该插件。
type Manager = {
  start(o: { duration?: number; lang?: string }): void;
  stop(): void;
  onStart: () => void;
  onRecognize: (r: { result: string }) => void;
  onStop: (r: { result: string; tempFilePath?: string }) => void;
  onError: (r: { retcode: number; msg: string }) => void;
};

let mgr: Manager | null = null;
function manager(): Manager | null {
  if (mgr) return mgr;
  try { mgr = (requirePlugin('WechatSI') as any).getRecordRecognitionManager() as Manager; } catch (e) { console.warn('同声传译插件不可用', e); }
  return mgr;
}

export interface VoiceHandlers {
  /** 边说边出的文字 */
  onText(text: string): void;
  /** 说完：最终文字（可能为空） */
  onEnd(text: string): void;
  /** 失败：给用户看的原因 */
  onFail(msg: string): void;
}

let cur: VoiceHandlers | null = null;
/** 还在等授权时就松手了（第一次会弹授权框，松手去点「允许」）：这次不开始录 */
let released = false;

/** 先确认麦克风权限（拒绝过就引导去设置），再开始识别 */
export function startVoice(h: VoiceHandlers): void {
  const m = manager();
  if (!m) { h.onFail('语音识别暂时不可用，可以用键盘上的语音输入'); return; }
  released = false;
  wx.authorize({
    scope: 'scope.record',
    success: () => {
      if (released) { h.onFail('可以用了，按住说话'); return; }
      cur = h;
      m.onRecognize = r => cur && cur.onText(r.result || '');
      m.onStop = r => { const c = cur; cur = null; if (c) c.onEnd(String(r.result || '').replace(/[。．.]$/, '')); };
      m.onError = r => {
        const c = cur; cur = null;
        if (!c) return;
        // -30003 说话时间太短 / 没听到声音
        c.onFail(r.retcode === -30003 || /short|空/.test(r.msg || '') ? '没听清，按住再说一次' : '语音识别失败，请再试一次');
      };
      m.start({ duration: 30000, lang: 'zh_CN' });
    },
    fail: e => {
      const msg = (e && e.errMsg) || '';
      if (/not declared/i.test(msg)) { h.onFail('小程序的隐私保护指引还没声明「麦克风」，可以先打字'); return; }
      wx.showModal({
        title: '需要麦克风权限', content: '说一句话记饮食要用到麦克风。去设置里打开「麦克风」后再试。', confirmText: '去设置',
        success: x => { if (x.confirm) wx.openSetting({}); }
      });
      h.onFail('');
    }
  });
}

/** 松手：结束录音，结果通过 onEnd 回来 */
export function stopVoice(): void {
  released = true;
  if (mgr && cur) mgr.stop();
}
