// 打卡：记今天已打卡、送积分、弹出庆祝。打卡面板和精简模式的「一键打卡」共用
import { awardXp } from './actions';
import { getState, setState } from './index';
import { records } from './records';
import { checkinWeek } from '../utils/checkin';
import { thisMonday } from '../utils/date';
import { playCheer } from '../utils/device';
import { normalize } from '../utils/streak';

/** sub = 庆祝页上的说明 */
export function checkinNow(sub: string): void {
  const s = getState();
  if ((s.ck || { done: false }).done) return;
  const days = [...(s.ckDays || []).filter(d => d !== s.day), s.day];
  const g = { ...s.game, ...normalize(s.game) }, goal = s.sched.days.length, wkDone = records.weekCount(thisMonday()), remain = Math.max(0, goal - wkDone);
  setState({ ck: { done: true }, ckDays: days });
  playCheer();
  const mile = g.paused ? '休息周 · 不影响连续周数' : remain ? `本周再练 ${remain} 次，连续就到 ${g.weeks + 1} 周` : `本周计划已完成，连续就到 ${g.weeks + 1} 周`;
  awardXp(20, '', {
    rocket: true, title: '打卡成功！', num: `${wkDone} / ${goal}`, unit: '本周训练', sub,
    chip: '+20 积分', week: checkinWeek(days),
    mile: { l: mile, v: `连续 ${g.weeks} 周`, pct: goal ? Math.min(100, Math.round(wkDone / goal * 100)) : 100 }
  });
}
