// 登录页（第一次打开，或点了需要登录的功能时）：两个选择都放在这里，不登录也能用。品牌 + 微信一键登录 + 协议勾选（默认不勾选）。
// 没勾选点登录 → 弹窗请用户阅读并选择「同意并登录」；勾选或弹窗同意 → 同时完成微信隐私授权 → 微信登录 → 记录同意 → 进入。
// 「暂不登录」返回，不影响继续使用。条款全文：隐私政策 / 用户协议在本页弹层展示（后台配置了网页地址时打开网页），隐私保护指引用微信官方页面。
import { notify } from '../../store/actions';
import { getState, setState } from '../../store/index';
import { cachedBoot } from '../../services/auth';
import { afterConsent, openDoc, signOut } from '../../services/boot';
import { PRIVACY_ITEMS, TERMS_ITEMS } from '../../utils/constants';
import { C } from '../../utils/colors';

/** 从别的页面来的回原页面；第一次打开时去引导（可跳过）或首页 */
const back = () => {
  const first = getCurrentPages().length < 2;
  setState({ welcomed: true });
  if (!first) wx.navigateBack();
  else if (getState().onboarded) wx.switchTab({ url: '/pages/home/index' });
  else wx.reLaunch({ url: '/pages/onboard/index' });
};
/** 后台配置了真实网页地址（不是占位）才打开网页 */
const hasWebDoc = (k: 'privacy' | 'terms') => { const b = cachedBoot(), u = b && b.docs ? b.docs[k] : ''; return !!u && !/example\.com/.test(u); };

Page({
  data: {
    checked: false,
    /** 第一次打开时没有上一页，不显示返回 */
    canBack: false,
    busy: false,
    /** 没勾选就点登录：弹窗确认 */
    ask: false,
    /** 勾选框提示抖动 */
    shake: false,
    /** 条款弹层：'' / privacy / terms */
    doc: '',
    docTitle: '',
    docItems: [] as { t: string; d: string }[],
    /** 登录失败的原因：可以重试，或先不登录返回 */
    failed: '',
    checkColor: C.onAccent
  },

  onLoad() { this.setData({ canBack: getCurrentPages().length > 1 }); },
  onCheck() { this.setData({ checked: !this.data.checked, shake: false }); },

  /** 没勾选时点「微信一键登录」 */
  onNeedCheck() {
    this.setData({ ask: true, shake: true });
    setTimeout(() => this.setData({ shake: false }), 500);
  },
  onAskClose() { this.setData({ ask: false }); },

  /** 勾选后点登录，或弹窗里「同意并登录」：按钮 open-type=agreePrivacyAuthorization，同时同意微信的隐私授权 */
  async onAgree() {
    if (this.data.busy) return;
    this.setData({ checked: true, ask: false, busy: true, failed: '' });
    try {
      await afterConsent(true);
      notify('登录成功', '记录正在同步');
      back();
    } catch (e) {
      const msg = (e as Error).message || '网络不太好';
      await signOut().catch(() => {}); // 没走完（同意没记上）：不留半登录状态
      this.setData({ busy: false, failed: msg });
      notify('登录失败', msg);
    }
  },
  /** 暂不登录：回去继续用，记录只存在手机里 */
  onLater() { back(); },

  onDoc(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as 'privacy' | 'terms' | 'contract';
    if (k === 'contract') { wx.openPrivacyContract({ fail: () => notify('暂时打不开', '稍后再试') }); return; }
    if (hasWebDoc(k)) { openDoc(k); return; }
    const items = k === 'privacy' ? PRIVACY_ITEMS : TERMS_ITEMS;
    this.setData({ doc: k, docTitle: k === 'privacy' ? '隐私政策' : '用户协议', docItems: items.map(([t, d]) => ({ t, d })) });
  },
  onDocClose() { this.setData({ doc: '' }); }
});
