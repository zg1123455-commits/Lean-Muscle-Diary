// 登录页（首次打开 / 撤回授权后）：品牌 + 微信一键登录 + 协议勾选（默认不勾选）。
// 没勾选点登录 → 弹窗请用户阅读并选择「同意并登录」；勾选或弹窗同意 → 同时完成微信隐私授权 → 微信登录 → 记录同意 → 进入。
// 「不同意并退出」退出小程序。条款全文：隐私政策 / 用户协议在本页弹层展示（后台配置了网页地址时打开网页），隐私保护指引用微信官方页面。
import { getState, setState } from '../../store/index';
import { notify } from '../../store/actions';
import { cachedBoot } from '../../services/auth';
import { afterConsent, openDoc } from '../../services/boot';
import { PRIVACY_ITEMS, TERMS_ITEMS } from '../../utils/constants';
import { C } from '../../utils/colors';

const enter = () => wx.reLaunch({ url: getState().onboarded ? '/pages/home/index' : '/pages/onboard/index' });
/** 后台配置了真实网页地址（不是占位）才打开网页 */
const hasWebDoc = (k: 'privacy' | 'terms') => { const b = cachedBoot(), u = b && b.docs ? b.docs[k] : ''; return !!u && !/example\.com/.test(u); };

Page({
  data: {
    checked: false,
    busy: false,
    /** 没勾选就点登录：弹窗确认 */
    ask: false,
    /** 勾选框提示抖动 */
    shake: false,
    /** 条款弹层：'' / privacy / terms */
    doc: '',
    docTitle: '',
    docItems: [] as { t: string; d: string }[],
    /** 登录失败的原因：可以重试，或先不登录进入 */
    failed: '',
    checkColor: C.onAccent
  },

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
      setState({ privacy: true });
      enter();
    } catch (e) {
      const msg = (e as Error).message || '网络不太好';
      this.setData({ busy: false, failed: msg });
      notify('登录失败', msg);
    }
  },
  /** 登录失败时：先不登录，记录只存在手机里，之后可在「我的」里登录 */
  onSkip() {
    setState(s => ({ privacy: true, user: { ...s.user, logged: false, out: true } }));
    enter();
  },
  onRefuse() { wx.exitMiniProgram({ fail: () => notify('请手动关闭小程序', '不同意的话无法使用') }); },

  onDoc(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as 'privacy' | 'terms' | 'contract';
    if (k === 'contract') { wx.openPrivacyContract({ fail: () => notify('暂时打不开', '稍后再试') }); return; }
    if (hasWebDoc(k)) { openDoc(k); return; }
    const items = k === 'privacy' ? PRIVACY_ITEMS : TERMS_ITEMS;
    this.setData({ doc: k, docTitle: k === 'privacy' ? '隐私政策' : '用户协议', docItems: items.map(([t, d]) => ({ t, d })) });
  },
  onDocClose() { this.setData({ doc: '' }); }
});
