// 协议全文（隐私政策 / 用户协议），地址来自后台配置；域名需登记为业务域名
Page({
  data: { url: '' },
  onLoad(q: Record<string, string>) { this.setData({ url: decodeURIComponent(q.url || '') }); }
});
