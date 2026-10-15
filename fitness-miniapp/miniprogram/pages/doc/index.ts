// 协议全文（隐私政策 / 用户协议）：web-view 打开后台配置的地址（域名需在小程序后台登记为业务域名）
Page({
  data: { url: '' },
  onLoad(q: Record<string, string | undefined>) { this.setData({ url: decodeURIComponent(q.url || '') }); }
});
