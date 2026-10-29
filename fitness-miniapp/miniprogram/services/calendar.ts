// 训练计划加到手机日历（只写入，不读取日历）：每个训练日一条「每周重复」的日程，在设置的训练时间提醒。
// 入口：首页第一次（弹窗问一次）、「我的 → 提醒与休息」里随时可以再加。
// 微信不支持从小程序删除已加的日程，计划改了以后可以再加一次，旧的在手机日历里删。
import { getState } from '../store/index';
import { setGame } from '../store/actions';
import { WD } from '../utils/constants';
import { DAY_MS, toIso, today } from '../utils/date';

/** 某个训练日（0 = 周一）下一次的训练时间（秒） */
function nextAt(wd: number, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number), t = today(), cur = (t.getDay() + 6) % 7;
  let d = new Date(t.getTime() + ((wd - cur + 7) % 7) * DAY_MS);
  d.setHours(h || 19, m || 0, 0, 0);
  if (d.getTime() < Date.now()) d = new Date(d.getTime() + 7 * DAY_MS);
  return Math.floor(d.getTime() / 1000);
}

const addRepeatEvent = (o: WechatMiniprogram.AddPhoneRepeatCalendarOption) => new Promise<void>((resolve, reject) => wx.addPhoneRepeatCalendar({ ...o, success: () => resolve(), fail: reject }));

/** 把每周训练日加到日历；返回加了几天。用户中途取消时只算已加的 */
export async function addPlanToCalendar(): Promise<number> {
  const s = getState(), days = [...s.sched.days].sort((a, b) => a - b), time = s.game.tTime || '19:00';
  let n = 0;
  for (const wd of days) {
    try {
      await addRepeatEvent({
        title: '薄肌日记 · 训练', startTime: nextAt(wd, time), allDay: false, alarm: true, alarmOffset: 0, repeatInterval: 'week',
        description: `每${WD[wd]} ${time} 训练。打开「薄肌日记Lab」小程序查看今天练什么。`
      });
      n++;
    } catch (e) {
      const m = (e && (e as any).errMsg) || '';
      if (/cancel/i.test(m)) break;
      if (/not declared/i.test(m)) { wx.showModal({ title: '暂时不能添加', content: '小程序的隐私保护指引还没声明「日历（仅写入）」，开发者补上后即可使用。', showCancel: false }); break; }
      if (/auth|deny/i.test(m)) { wx.showModal({ title: '需要日历权限', content: '去设置里打开「添加到日历」权限后再试。', confirmText: '去设置', success: x => { if (x.confirm) wx.openSetting({}); } }); break; }
      console.warn('添加日历失败', m);
      break;
    }
  }
  if (n) setGame({ calAt: toIso(today()), calKey: `${days.join(',')}@${time}` });
  return n;
}

/** 首页第一次：问一次要不要加到日历（不管选什么都只问这一次） */
export function askCalendarOnce(): void {
  const s = getState();
  if (s.game.calAsked || !s.user.logged || !s.sched.days.length) return;
  setGame({ calAsked: true });
  const days = [...s.sched.days].sort((a, b) => a - b).map(d => WD[d]).join('、');
  wx.showModal({
    title: '把训练计划加到手机日历？', content: `每${days} ${s.game.tTime || '19:00'} 在手机日历里提醒你训练。以后可以在「我的 → 提醒与休息」里再加。`,
    confirmText: '添加', cancelText: '暂不',
    success: r => { if (r.confirm) addPlanToCalendar().then(n => { if (n) wx.showToast({ title: `已添加 ${n} 天`, icon: 'success' }); }); }
  });
}
