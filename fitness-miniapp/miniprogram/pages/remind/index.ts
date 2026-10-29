// 提醒与休息：训练提醒、每周目标提醒（哪天几点检查）、训练计划加到手机日历、拍的饭菜存到相册、休息一段时间（多久、回来后重量降多少）
import { getState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { setGame } from '../../store/actions';
import { C, chip } from '../../utils/colors';
import { WD } from '../../utils/constants';
import { DAY_MS, monthDay, today } from '../../utils/date';
import { currentPlan } from '../../utils/training';
import { addPlanToCalendar } from '../../services/calendar';

const TRAIN_TIMES = ['07:00', '12:00', '18:00', '19:00', '20:00', '21:00'];
const CHECK_TIMES = ['08:00', '12:00', '18:00', '20:00', '21:30'];
const PAUSE_LENS = [3, 5, 7, 14, 21];
const PAUSE_DROPS = [0, 10, 20, 30];
const onOff = (on: boolean) => ({ t: on ? '开' : '关', fg: on ? C.accent300 : C.n500 });

Page({
  data: { remDays: [], remTimes: [], pLens: [], pDrops: [] } as Record<string, any>,

  onLoad() { connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), g = s.game, rd = g.rDay ?? WD.indexOf('周五'), rt = g.rTime || '20:00', pl = g.pLen ?? 7, pdp = g.pDrop ?? 20;
    const plL = pl % 7 ? `${pl} 天` : `${pl / 7} 周`, endT = monthDay(new Date(today().getTime() + (pl - 1) * DAY_MS));
    update(this as any, {
      tTime: g.tTime, tr: onOff(g.tRem),
      trSub: g.tRem ? `训练日 ${g.tTime} 推送「今天${currentPlan(s).day}日，${g.tTime}」` : '已关闭',
      calSub: g.calAt
        ? (g.calKey === `${[...s.sched.days].sort((a, b) => a - b).join(',')}@${g.tTime}` ? `已添加（${g.calAt.slice(5).replace('-', '/')}）· 每${[...s.sched.days].sort((a, b) => a - b).map(d => WD[d].slice(1)).join('、')} ${g.tTime}` : '训练日或时间改过了，可以再加一次（旧的在手机日历里删）')
        : `每${[...s.sched.days].sort((a, b) => a - b).map(d => WD[d].slice(1)).join('、')} ${g.tTime} 在手机日历里提醒`,
      calBtn: g.calAt ? '再加一次' : '添加',
      ms: onOff(g.mealSave !== false),
      rm: onOff(g.remind), remindOn: !!g.remind,
      remindSub: g.remind ? `每${WD[rd]} ${rt} 检查，还没练够 ${s.sched.days.length} 次就提醒一次` : '已关闭',
      remDays: WD.map((l, k) => ({ k, l: l.slice(1), ...chip(k === rd) })),
      remTimes: CHECK_TIMES.map(t => ({ l: t, ...chip(t === rt) })),
      ps: onOff(g.paused),
      pausedSub: g.paused ? `休息中，到 ${endT} 结束 · 不影响连续周数，不发提醒` : `出差、生病、太累时用 · 休息 ${plL}，回来${pdp ? `重量先降 ${pdp}%` : '按原重量练'}`,
      pLens: PAUSE_LENS.map(n => ({ n, l: n % 7 ? `${n} 天` : `${n / 7} 周`, ...chip(n === pl) })),
      pDrops: PAUSE_DROPS.map(n => ({ n, l: n ? `重量降 ${n}%` : '不降', ...chip(n === pdp) }))
    });
  },

  onTrainToggle() { setGame({ tRem: !getState().game.tRem }); },
  onTrainTime() { const t = getState().game.tTime, i = TRAIN_TIMES.indexOf(t); setGame({ tTime: TRAIN_TIMES[(i + 1) % TRAIN_TIMES.length] }); },
  onCalendar() { addPlanToCalendar().then(n => { if (n) wx.showToast({ title: `已添加 ${n} 天`, icon: 'success' }); }); },
  onMealSaveToggle() { setGame({ mealSave: getState().game.mealSave === false }); },
  onRemindToggle() { setGame({ remind: !getState().game.remind }); },
  onRemDay(e: WechatMiniprogram.TouchEvent) { setGame({ rDay: Number(e.currentTarget.dataset.k) }); },
  onRemTime(e: WechatMiniprogram.TouchEvent) { setGame({ rTime: e.currentTarget.dataset.l }); },
  /** 结束休息时，回来后的第一次训练按设置降重量 */
  onPauseToggle() {
    const g = getState().game;
    setGame(g.paused ? { paused: false, adj: 1 - (g.pDrop ?? 20) / 100, adjWhy: '休息后回归' } : { paused: true });
  },
  onPauseLen(e: WechatMiniprogram.TouchEvent) { setGame({ pLen: Number(e.currentTarget.dataset.n) }); },
  onPauseDrop(e: WechatMiniprogram.TouchEvent) { setGame({ pDrop: Number(e.currentTarget.dataset.n) }); }
});
