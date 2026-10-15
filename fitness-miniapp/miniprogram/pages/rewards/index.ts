// 积分与奖励（测试中）：等级和积分、本周训练和连续周数、积分规则、下一个里程碑
import { getState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { setGame } from '../../store/actions';
import { records } from '../../store/records';
import { C } from '../../utils/colors';
import { RULES } from '../../utils/constants';
import { thisMonday } from '../../utils/date';
import { f1, thousands } from '../../utils/format';
import { normalize } from '../../utils/streak';

Page({
  data: { rules: RULES.map(([l, v]) => ({ l, v })), flameColor: C.accent600 } as Record<string, any>,

  onLoad() { connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), g = s.game, st = normalize(g), into = g.xp % 500, sq = records.bestOf('深蹲'), bw = s.profile.weight || 65;
    update(this as any, {
      lvl: `Lv.${Math.floor(g.xp / 500) + 1}`, total: `累计 ${thousands(g.xp)} 积分`,
      week: `${records.weekCount(thisMonday())}/${s.sched.days.length}`,
      weekSub: g.paused ? '休息周 · 本周不计入连续记录' : `连续 ${st.weeks} 周按计划完成 · 最长 ${st.best} 周 · 保护卡 ${st.cards} 张`,
      flameColor: s.wFin ? C.accent : C.accent600, flameLit: s.wFin,
      xp: `${into} / 500 积分`, xpPct: Math.round(into / 5),
      rulesOn: !!g.rules, rulesTxt: g.rules ? '收起规则' : '积分怎么算 ›',
      mile: '下一个里程碑 · 深蹲 = 1× 体重', mileV: `${f1(sq)} / ${f1(bw)} kg`, milePct: Math.min(100, Math.round(sq / bw * 100))
    });
  },
  onRules() { setGame({ rules: !getState().game.rules }); }
});
