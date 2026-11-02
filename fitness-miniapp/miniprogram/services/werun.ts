// 微信运动步数：wx.login（先拿新 code，保证加密用的 session_key 和后端换到的一致）→ wx.getWeRunData → 后端解密 → 写入今天的步数。
// 前提：用户授权 scope.werun；小程序后台的隐私保护指引里声明了「微信运动步数」（没声明时微信直接拒绝调用）。
// 时机：登录后第一次到首页自动请求一次授权；授权后每次打开首页、从后台切回小程序都自动同步（5 分钟内不重复）
import { getState, setState } from '../store/index';
import { ensureLogin, syncWeRun } from './auth';

const ASKED = 'fit-werun-asked';
let lastSync = 0, running: Promise<number | null> | null = null;
const promisify = <T>(fn: (o: any) => void): Promise<T> => new Promise((resolve, reject) => fn({ success: resolve, fail: reject }));

/** 失败原因 → 给用户看的说明 */
function failReason(m: string): string {
  if (/privacy|not declared/i.test(m)) return '小程序还没在隐私保护指引里声明「微信运动步数」';
  if (/auth|deny/i.test(m)) return '没有授权微信运动';
  return '读取微信运动失败';
}

/**
 * 同步今天的微信步数，返回步数；没同步时返回 null。
 * mode：tap = 用户点了「步数」（没授权弹微信授权框，拒绝过引导去设置）；
 *       auto = 打开首页 / 切回前台（已授权就静默同步；从没问过就自动请求一次授权）
 */
export function syncSteps(mode: 'tap' | 'auto'): Promise<number | null> {
  if (!running) running = doSync(mode).finally(() => { running = null; });
  return running;
}

async function doSync(mode: 'tap' | 'auto'): Promise<number | null> {
  if (mode === 'auto' && Date.now() - lastSync < 5 * 60 * 1000) return null;
  if (!getState().user.logged) { if (mode === 'tap') throw new Error('登录后才能同步微信步数'); return null; }
  if (mode === 'auto') {
    const set = await promisify<WechatMiniprogram.GetSettingSuccessCallbackResult>(o => wx.getSetting(o)).catch(() => null);
    const auth = set ? set.authSetting['scope.werun'] : undefined;
    let asked = false;
    try { asked = !!wx.getStorageSync(ASKED); } catch (e) { /* 首次 */ }
    // 拒绝过（false）不再自动问；没问过（undefined）自动问一次
    if (auth === false || (auth !== true && asked)) return null;
  }
  try { wx.setStorageSync(ASKED, 1); } catch (e) { /* 下次可能再问一次 */ }
  await ensureLogin();
  const login = await promisify<WechatMiniprogram.LoginSuccessCallbackResult>(o => wx.login(o));
  let run: WechatMiniprogram.GetWeRunDataSuccessCallbackResult;
  try {
    run = await promisify(o => wx.getWeRunData(o));
  } catch (e: any) {
    const m = (e && e.errMsg) || '';
    console.warn('getWeRunData 失败', m);
    if (mode === 'tap' && /auth|deny/i.test(m) && !/privacy|not declared/i.test(m)) {
      wx.showModal({
        title: '需要微信运动权限', content: '打开后，首页会自动同步你今天的微信步数。', confirmText: '去设置',
        success: x => { if (x.confirm) wx.openSetting({}); }
      });
    }
    throw new Error(failReason(m));
  }
  const r = await syncWeRun(login.code, run.encryptedData, run.iv);
  lastSync = Date.now();
  setState(st => ({ body: { ...st.body, steps: r.today } }));
  return r.today;
}
