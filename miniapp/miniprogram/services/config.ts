// 环境配置。默认走微信云托管：wx.cloud.callContainer 调后端（不需要登记 request 合法域名），
// 文件用 wx.cloud.uploadFile 直传云托管对象存储。
// 不用云托管时把 cloud 置为 null，改用 apiBase（自建服务器，需登记合法域名）。
const ENV = (() => {
  try { return wx.getAccountInfoSync().miniProgram.envVersion; } catch (e) { return 'release'; }
})();

export const config = {
  env: ENV,
  cloud: { env: 'prod-d8gq4qd1qbbc913ed', service: 'springboot-vbqm' } as { env: string; service: string } | null,
  apiBase: 'https://api.example.com',
  // 与后端 privacy_policy 表里的生效版本一致；协议改版时两边同时 +1，用户会被要求重新同意
  policyVersion: 1,
  timeoutMs: 15000
};
