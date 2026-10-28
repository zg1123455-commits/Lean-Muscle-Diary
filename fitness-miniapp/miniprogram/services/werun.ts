// 微信运动步数：wx.login（先拿新 code，保证加密用的 session_key 和后端换到的一致）→ wx.getWeRunData → 后端解密 → 写入今天的步数。
// 首次需要用户授权「微信运动步数」；授权过之后打开首页自动同步（10 分钟最多一次）
import { getState, setState } from '../store/index';
import { ensureLogin, syncWeRun } from './auth';

let lastSync = 0;
const call = <T>(fn: (o: any) => void): Promise<T> => new Promise((resolve, reject) => fn({ success: resolve, fail: reject }));

/**
 * 同步今天的微信步数，返回步数；没同步时返回 null。
 * interactive = 用户点了「同步」：没授权会弹微信授权框，拒绝过会引导去设置；否则只在已授权时静默同步
 */
export async function syncSteps(interactive: boolean): Promise<number | null> {
  if (!interactive && Date.now() - lastSync < 10 * 60 * 1000) return null;
  const s = getState();
  if (!s.user.logged) return null;
  if (!interactive) {
    const set = await call<WechatMiniprogram.GetSettingSuccessCallbackResult>(o => wx.getSetting(o)).catch(() => null);
    if (!set || set.authSetting['scope.werun'] !== true) return null;
  }
  await ensureLogin();
  const login = await call<WechatMiniprogram.LoginSuccessCallbackResult>(o => wx.login(o));
  let run: WechatMiniprogram.GetWeRunDataSuccessCallbackResult;
  try {
    run = await call(o => wx.getWeRunData(o));
  } catch (e: any) {
    const m = (e && e.errMsg) || '';
    if (interactive && /auth|deny/i.test(m)) {
      wx.showModal({
        title: '需要微信运动权限', content: '打开后，首页会自动同步你今天的微信步数。', confirmText: '去设置',
        success: x => { if (x.confirm) wx.openSetting({}); }
      });
    }
    throw new Error(/auth|deny/i.test(m) ? '没有授权微信运动' : '读取微信运动失败');
  }
  const r = await syncWeRun(login.code, run.encryptedData, run.iv);
  lastSync = Date.now();
  setState(st => ({ body: { ...st.body, steps: r.today } }));
  return r.today;
}
