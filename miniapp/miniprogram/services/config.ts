// 后端地址：
//   · 开发者工具模拟器里 → 本机后端 http://127.0.0.1:8080（本地联调，先运行 deploy/local/start.sh）
//   · 真机预览 / 体验版 / 正式版 → 微信云托管（wx.cloud.callContainer，不需要登记 request 合法域名）
// 想在模拟器里也连云托管，把 LOCAL_IN_DEVTOOLS 改成 false。
const LOCAL_IN_DEVTOOLS = true;
const LOCAL_API = 'http://127.0.0.1:8080';
const CLOUD = { env: 'prod-d8gq4qd1qbbc913ed', service: 'springboot-vbqm' };

const ENV = (() => {
  try { return wx.getAccountInfoSync().miniProgram.envVersion; } catch (e) { return 'release'; }
})();
const IN_DEVTOOLS = (() => {
  try { return (wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()).platform === 'devtools'; } catch (e) { return false; }
})();
const LOCAL = LOCAL_IN_DEVTOOLS && IN_DEVTOOLS && ENV === 'develop';

export const config = {
  env: ENV,
  local: LOCAL,
  cloud: (LOCAL ? null : CLOUD) as { env: string; service: string } | null,
  apiBase: LOCAL ? LOCAL_API : '',
  // 与后端 privacy_policy 表里的生效版本一致；协议改版时两边同时 +1，用户会被要求重新同意
  policyVersion: 1,
  timeoutMs: 15000
};
