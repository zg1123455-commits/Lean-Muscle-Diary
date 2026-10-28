// 后端地址：
//   · 开发者工具模拟器（开发版）→ 本机后端 http://127.0.0.1:8080（先运行 deploy/local/start-server.sh）
//   · 真机预览 / 体验版 / 正式版 → 自己服务器的 HTTPS 域名
// 上线前：把 SERVER_URL 改成你的域名，并在小程序后台「开发管理 → 服务器域名」登记：
//   request 合法域名 = SERVER_URL，uploadFile 合法域名 = SERVER_URL，downloadFile 合法域名 = 文件域名（见 deploy/.env 的 FILES_DOMAIN）
const SERVER_URL = 'https://api.bojiriji.cn';
const LOCAL_URL = 'http://127.0.0.1:8080';
/** 模拟器连本机后端（先运行 deploy/local/start-server.sh）；想连线上服务器改成 false */
const LOCAL_IN_DEVTOOLS = true;

const envVersion = (() => {
  try { return wx.getAccountInfoSync().miniProgram.envVersion; } catch (e) { return 'release'; }
})();
const inDevtools = (() => {
  try { return (wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()).platform === 'devtools'; } catch (e) { return false; }
})();
const useLocal = LOCAL_IN_DEVTOOLS && inDevtools && envVersion === 'develop';

export const config = {
  envVersion,
  apiBase: useLocal ? LOCAL_URL : SERVER_URL,
  /** 与后端 privacy_policy 的生效版本一致；协议改版时两边同时 +1，用户会被要求重新同意 */
  policyVersion: 1,
  timeoutMs: 15000
};
