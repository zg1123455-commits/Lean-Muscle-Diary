// 首次打开：隐私授权。同意后登录、记录同意，进入引导（老用户回到首页）
import { getState, setState } from '../../store/index';
import { note } from '../../store/actions';
import { afterConsent, openDoc } from '../../services/boot';
import { PRIVACY_ITEMS } from '../../utils/constants';

Page({
  data: {
    items: PRIVACY_ITEMS.map(([t, d]) => ({ t, d })),
    /** 点了「不同意」：显示退出 / 再看看 */
    refused: false
  },

  onAgree() {
    setState({ privacy: true });
    afterConsent(true);
    wx.reLaunch({ url: getState().onboarded ? '/pages/home/index' : '/pages/onboard/index' });
  },
  onRefuse() { this.setData({ refused: true }); },
  onBack() { this.setData({ refused: false }); },
  onExit() { wx.exitMiniProgram({ fail: () => note('已退出', '') }); },
  onTerms() { openDoc('terms'); },
  onPrivacy() { openDoc('privacy'); }
});
