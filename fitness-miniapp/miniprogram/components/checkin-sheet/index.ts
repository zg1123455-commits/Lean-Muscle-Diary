// 打卡面板：睡眠、精神、身体三项，记任意一项就能打卡（练完训练也会自动打卡）；已打卡后可以改状态
import { award, note } from '../../store/actions';
import { getState, setState, subscribe } from '../../store/index';
import { applyStatusOption, statusRows } from '../../store/status';
import { records } from '../../store/records';
import { checkinWeek, checkinsThisWeek } from '../../utils/checkin';
import { C } from '../../utils/colors';
import { thisMonday } from '../../utils/date';
import { cheer } from '../../utils/device';
import { normalize } from '../../utils/streak';
import { dayCalc } from '../../utils/training';

const KEYS = ['sleep', 'energy', 'body'];

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: { show: { type: Boolean, value: false } },
  data: { v: {} as Record<string, any> },
  lifetimes: {
    attached() { (this as any).unsub = subscribe(() => { if (this.data.show) this.render(); }); },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  observers: { show(v: boolean) { if (v) this.render(); } },
  methods: {
    render() {
      const s = getState(), ck = s.ck || { done: false }, q = s.qc || {};
      const rows = statusRows(s).filter(r => KEYS.includes(r.key)), nSt = rows.filter(r => r.done).length, ok = nSt > 0, full = nSt === rows.length;
      const rest = dayCalc(s.sched.days, s.plan.length).rest, tired = q.energy === 0 || (q.sleep != null && (s.body.sleep || 0) <= 6);
      const aiFull = rest ? '休息日：AI 会参考睡眠和身体状态，安排下次训练的重量。' : tired ? '今天状态一般：AI 会把加重改成保持，组间多休息 30 秒。' : '状态不错：今天按计划加重。';
      this.setData({
        v: {
          streak: `本周已打卡 ${checkinsThisWeek(s.ckDays)} 天`,
          rows, prog: `${nSt} / ${rows.length}`,
          ai: !ok ? '记任意一项就能打卡。三项都记，AI 会按今天的状态调整重量。' : !full ? '已经可以打卡。再补齐另外几项，AI 会按今天的状态调整重量。' : aiFull,
          aiFg: ok ? C.accent200 : C.n400,
          btn: ck.done ? '保存修改' : ok ? '打卡' : '先记一项状态',
          btnBg: ok || ck.done ? C.accent : C.n800, btnFg: ok || ck.done ? C.onAccent : C.n400,
          reward: ck.done ? '修改状态不影响打卡' : '打卡 +20 积分',
          // 打卡成功页用
          ok, full, aiFull
        }
      });
    },
    onOption(e: WechatMiniprogram.TouchEvent) {
      const { key, i } = e.currentTarget.dataset;
      if (applyStatusOption(key, i) === 'pain') this.triggerEvent('pain');
    },
    onCheckin() {
      const s = getState(), ck = s.ck || { done: false }, { ok, full, aiFull } = this.data.v;
      if (ck.done) { this.triggerEvent('close'); note('已保存', '状态已更新'); return; }
      if (!ok) { note('还差一点', '睡眠、精神、身体任选一项就行'); return; }
      const days = [...(s.ckDays || []).filter(d => d !== s.day), s.day];
      const g = { ...s.game, ...normalize(s.game) }, goal = s.sched.days.length, wkDone = records.weekCount(thisMonday()), remain = Math.max(0, goal - wkDone);
      setState({ ck: { done: true }, ckDays: days });
      this.triggerEvent('close');
      cheer();
      const mile = g.paused ? '休息周 · 不影响连续周数' : remain ? `本周再练 ${remain} 次，连续就到 ${g.weeks + 1} 周` : `本周计划已完成，连续就到 ${g.weeks + 1} 周`;
      award(20, '', {
        rocket: true, title: '打卡成功！', num: `${wkDone} / ${goal}`, unit: '本周训练', sub: ok && !full ? '状态已记下，补齐另外几项，AI 调整得更准。' : aiFull,
        chip: '+20 积分', week: checkinWeek(days),
        mile: { l: mile, v: `连续 ${g.weeks} 周`, pct: goal ? Math.min(100, Math.round(wkDone / goal * 100)) : 100 }
      });
    },
    onLater() {
      this.triggerEvent('close');
      note('好的', '练完训练会自动打卡，状态随时补上就行');
    }
  }
});
