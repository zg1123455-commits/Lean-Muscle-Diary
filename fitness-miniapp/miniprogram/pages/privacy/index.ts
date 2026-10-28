// 首次打开：隐私授权。同意 → 同时完成微信隐私授权 → 微信登录 → 记录同意 → 进入引导（老用户回到首页）；不同意 → 退出小程序
import { getState, setState } from '../../store/index';
import { note } from '../../store/actions';
import { afterConsent, openDoc } from '../../services/boot';
import { PRIVACY_ITEMS } from '../../utils/constants';

const enter = () => wx.reLaunch({ url: getState().onboarded ? '/pages/home/index' : '/pages/onboard/index' });

Page({
  data: {
    items: PRIVACY_ITEMS.map(([t, d]) => ({ t, d })),
    busy: false,
    /** 登录失败：可以重试，或先不登录进入（只用本机数据） */
    failed: ''
  },

  /** 「同意并登录」：按钮 open-type=agreePrivacyAuthorization，点一次同时同意微信的隐私授权 */
  async onAgree() {
    if (this.data.busy) return;
    this.setData({ busy: true, failed: '' });
    try {
      await afterConsent(true);
      setState({ privacy: true });
      enter();
    } catch (e) {
      const msg = (e as Error).message || '网络不太好';
      this.setData({ busy: false, failed: msg });
      note('登录失败', msg);
    }
  },
  /** 登录失败时：先不登录，记录只存在手机里，之后可在「我的」里登录 */
  onSkip() {
    setState(s => ({ privacy: true, user: { ...s.user, logged: false, out: true } }));
    enter();
  },
  onRefuse() { wx.exitMiniProgram({ fail: () => note('请手动关闭小程序', '不同意的话无法使用') }); },
  onTerms() { openDoc('terms'); },
  onPrivacy() { openDoc('privacy'); },
  onContract() { wx.openPrivacyContract({ fail: () => note('暂时打不开', '稍后再试') }); }
});
