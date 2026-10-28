// 协议全文（隐私政策 / 用户协议）：
//   · 后台配置了真实网页地址 → web-view 打开（域名需在小程序后台登记为业务域名）
//   · 没配置（或还是占位地址）→ 显示小程序内置的条款（utils/constants.ts 的 PRIVACY_ITEMS / TERMS_ITEMS）
import { PRIVACY_ITEMS, TERMS_ITEMS } from '../../utils/constants';

Page({
  data: { url: '', title: '', items: [] as { t: string; d: string }[] },
  onLoad(q: Record<string, string | undefined>) {
    const url = decodeURIComponent(q.url || '');
    if (url) { this.setData({ url }); return; }
    const privacy = q.kind !== 'terms';
    this.setData({ title: privacy ? '隐私政策' : '用户协议', items: (privacy ? PRIVACY_ITEMS : TERMS_ITEMS).map(([t, d]) => ({ t, d })) });
  },
  onContract() { wx.openPrivacyContract({}); }
});
