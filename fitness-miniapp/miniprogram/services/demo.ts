// 开发调试用：造一份「在进步中」的测试数据（只在开发版可用）。
// 在开发者工具 Console 里执行：getApp().seedDemo()      默认造最近 14 天
//                             getApp().seedDemo(30)    造最近 30 天
// 走的是「从备份恢复」同一条路：记录合并进本机，并上传到当前连着的后端（模拟器默认是本机后端）。
// 重复执行不会重复造（clientId 固定），想重来先在「我的 → 数据与账号」注销或清缓存。
import { getState } from '../store/index';
import { records } from '../store/records';
import type { BodyRecord, MealRecord, WorkoutRecord } from '../store/records';
import { DAY_MS, toIso, today } from '../utils/date';
import { nextWeight, snapWeight } from '../utils/equipment';
import { STARTER } from '../utils/constants';
import { importBackup } from './backup';
import { config } from './config';

const MEALS: [string, string, number, number][] = [
  ['早餐', '两个鸡蛋 + 一杯牛奶 + 全麦面包', 26, 480],
  ['早餐', '燕麦粥 + 一个鸡蛋 + 无糖酸奶', 22, 420],
  ['午餐', '鸡胸肉饭（鸡胸 150 g + 米饭 1 碗 + 西兰花）', 42, 650],
  ['午餐', '牛肉面加个蛋', 32, 720],
  ['晚餐', '清蒸鱼 + 米饭半碗 + 炒青菜', 35, 540],
  ['晚餐', '番茄炒蛋 + 豆腐汤 + 米饭', 28, 610],
  ['加餐', '蛋白粉一勺 + 香蕉', 25, 220]
];

export function seedDemo(days = 14): string {
  if (config.envVersion !== 'develop') return '只在开发版可用';
  days = Math.max(7, Math.min(90, Math.floor(days)));
  const s = getState(), t = today(), dateOf = (ago: number) => toIso(new Date(t.getTime() - ago * DAY_MS));
  const workouts: WorkoutRecord[] = [], meals: MealRecord[] = [], body: BodyRecord[] = [];
  const cur: Record<string, number> = {}, times: Record<string, number> = {};
  let pi = 0;

  for (let ago = days; ago >= 1; ago--) {
    const date = dateOf(ago), k = days - ago; // k：第几天（0 起）
    // 训练：隔一天练一次，按计划轮换；每个动作练两次加一档（器械真实档位）
    if (k % 2 === 0) {
      const P = s.plan[pi % s.plan.length];
      pi++;
      workouts.push({
        clientId: `demo-w-${date}`, date, dayName: P.day, planIndex: (pi - 1) % s.plan.length, kcal: 280 + (k % 5) * 20, durationMin: 50 + (k % 4) * 5,
        exercises: P.ex.map(e => {
          const n = (times[e.name] = (times[e.name] || 0) + 1);
          if (cur[e.name] == null) cur[e.name] = snapWeight(e, STARTER[e.name] != null ? STARTER[e.name] : e.big ? 40 : 10);
          else if (n % 2 === 1) cur[e.name] = nextWeight(e, cur[e.name]);
          const w = cur[e.name], top = n % 2 === 0 ? e.hi : Math.round((e.lo + e.hi) / 2);
          return { name: e.name, lo: e.lo, hi: e.hi, big: !!e.big, sets: Array.from({ length: e.n }, (_, i) => ({ w, r: Math.max(e.lo, top - i), f: i === e.n - 1 ? '刚好' : '轻松' })) };
        })
      });
    }
    // 饮食：每天早、午、晚，隔天加餐
    [0, 2, 4].forEach((base, j) => {
      const m = MEALS[base + ((k + j) % 2)];
      meals.push({ clientId: `demo-m-${date}-${j}`, date, slot: m[0], text: m[1], protein: m[2], kcal: m[3], source: '测试数据' });
    });
    if (k % 2) meals.push({ clientId: `demo-m-${date}-3`, date, slot: '加餐', text: MEALS[6][1], protein: MEALS[6][2], kcal: MEALS[6][3], source: '测试数据' });
    // 身体：体重缓慢下降（带波动），每周量一次腰围 / 胸围 / 体脂
    const weekly = k % 7 === 0;
    body.push({
      date, weight: Math.round((72 - k * 0.08 + ((k * 37) % 5 - 2) * 0.1) * 10) / 10,
      bf: weekly ? Math.round((20 - k * 0.05) * 10) / 10 : null, steps: 6000 + ((k * 1373) % 6000), sleep: 6.5 + ((k * 3) % 4) * 0.5, cardio: k % 3 === 0 ? 20 : null,
      waist: weekly ? Math.round((84 - k * 0.1) * 10) / 10 : null, chest: weekly ? Math.round((96 + k * 0.05) * 10) / 10 : null, arm: null, neck: null, hip: null,
      water: 1800 + (k % 4) * 200, energy: k % 3, supp: null, pain: null, painLevel: null
    });
  }

  const msg = importBackup(JSON.stringify({ v: 2, at: toIso(t), prefs: {}, records: { workouts, meals, body } }));
  return `${msg}（共 ${days} 天，现有 ${records.workouts.length} 次训练）`;
}
