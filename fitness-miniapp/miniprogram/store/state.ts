// 全局状态的结构和初始值。会保存到手机里的字段见 PERSIST_KEYS；其余是临时界面状态。
import { DEFAULT_FEATURES, PLAN } from '../utils/constants';
import type { PlanDay } from '../utils/constants';
import { todayIso } from '../utils/date';
import { records } from './records';
import type { SessionItem } from './records';

/** 一组：重量、次数、感受 */
export interface WorkSet { w: number; r: number; f?: string }
/** 一餐（今天） */
export interface Meal {
  id: number | string; slot: string; text: string; p: number | null; kcal: number | null; by: string;
  /** 脂肪、碳水、膳食纤维 g（没估算时不带） */
  fat?: number | null; carb?: number | null; fiber?: number | null;
}
/** 今天的身体数据（null = 没记） */
export interface Body {
  water: number; weight: number | null; bf: number | null; steps: number | null; sleep: number | null; cardio: number | null;
  waist: number | null; chest: number | null; arm: number | null; neck?: number | null; hip?: number | null;
}
export interface Profile { sex: '男' | '女'; height: number; weight: number; age: number; goal: string; stepGoal: number }
/** 积分、连续周、提醒、休息周、不适标记 */
export interface Game {
  xp: number; weeks: number; best: number; cards?: number; settled?: string; restWks?: string[];
  adj: number; adjWhy: string; paused: boolean; remind: boolean; tRem: boolean; tTime: string;
  pain: string[]; painLvl: number; prot: boolean; rules: boolean; rDay?: number; rTime?: string; pLen?: number; pDrop?: number;
  /** 日历：首页问过没有、最近一次加到日历的日期和当时的训练日 / 时间 */
  calAsked?: boolean; calAt?: string; calKey?: string;
  /** 拍的饭菜照片自动存到相册（默认开） */
  mealSave?: boolean;
}
/** AI 服务：内置（走后端）或自带 DeepSeek Key */
/** thinking：是否开启模型的思考模式（回答更周全，但更慢、更耗 token），内置和自带 Key 都生效 */
export interface ApiConfig { mode: 'builtin' | 'own'; url: string; key: string; model: string; thinking?: boolean }
export interface ChatMessage { id: number; role: 'user' | 'ai'; t: string; warn?: boolean; err?: boolean }
/** 一次对话：标题（第一句问题）、最后对话的时间、消息（只存手机） */
export interface ChatSession { id: string; title: string; at: number; msgs: ChatMessage[] }
/** 休息计时：结束时间、总秒数、是否已振动提醒 */
export interface RestTimer { end: number; total: number; buzz?: boolean }
export interface Toast { id: number; t: string; l: string }
/** 庆祝动画（练完、打卡、蛋白质达标…） */
export interface Celebrate {
  id: number; rocket?: boolean; title: string; num: string; unit: string; sub?: string; chip?: string; gain?: number; prev?: number;
  meal?: { a: number; b: number; t: number }; week?: { l: string; on: boolean; today: boolean }[]; mile?: { l: string; v: string; pct: number };
}
/** 撤销条：恢复到记录 / 删除这一组之前 */
export interface Undo { id: number; l: string; rest: boolean; wSets: WorkSet[][]; xp: number }

export interface AppState {
  // ── 账号与授权
  privacy: boolean;
  onboarded: boolean;
  /** 第一次打开时在登录页选过（登录 / 不登录） */
  welcomed: boolean;
  obStep: number;
  /** logged：已登录（有服务端会话）；out：用户在「我的」里主动退出，之后不再自动登录，直到再点登录 */
  user: { logged: boolean; nick: string; avatar: string | null; out?: boolean };
  profile: Profile;
  api: ApiConfig;
  quota: { day: string; used: number };
  feat: Record<string, boolean>;
  /** 后台远程关闭的功能（用户不能再打开） */
  remoteFeat: Record<string, boolean>;

  // ── 今天（跨天清空）
  day: string;
  body: Body;
  /** 跨天时沿用的上一次数值（没确认前不算今天的测量） */
  bodyBase: Partial<Body>;
  supp: { whey: boolean; creatine: boolean; photo?: boolean };
  /** 今天状态各项是否已记：weight / sleep / energy(0 很累 1 一般 2 好) / body */
  qc: { weight?: boolean; sleep?: boolean; energy?: number; body?: boolean };
  meals: Meal[];
  mealId: number;
  mealSlot: string;
  recs: [string, number, number, string][] | null;
  recBy: string;
  /** 最近推荐过的下一餐（避免重复推荐） */
  recSeen: string[];
  ck: { done: boolean };
  ckDays: string[];

  // ── 训练
  plan: PlanDay[];
  /** 每周安排：days = 星期几练（周一为 0）；map = 那天练第几个训练日（没指定的按先后轮流） */
  sched: { mode: 'rec' | 'custom'; days: number[]; map?: Record<number, number> };
  dayIdx: number;
  /** 今天在训练页改练的训练日（只对当天有效） */
  pick: { day: string; idx: number } | null;
  wEx: number;
  wSets: WorkSet[][];
  wFin: boolean;
  wAI: string;
  /** 热身组：`${dayIdx}-${wEx}` → 已完成的热身序号 */
  wu: Record<string, number[]>;
  wuSkip: Record<string, boolean>;
  /** 练完后对「下次目标」的决定：ok 采纳 / no 不采纳 */
  nxDec: Record<string, 'ok' | 'no'>;
  /** 加重方案：动作 → 选中的方案 key */
  prog: Record<string, string>;
  progAI: Record<string, { rec: string; why: string }>;
  /** 不采纳建议，按上次练 */
  rej: Record<string, boolean>;
  wRest: RestTimer | null;
  /** 看过「每组留 1–2 下余力」提示 */
  rirSeen: boolean;

  // ── 历史与进步
  sess: SessionItem[];
  hxTracked: string[];
  hEx: string;
  hxRg: string;
  bwRg: string;
  prRg: string;
  /** 新用户阶段：练了几次（< 3 次时显示新手版进步页），null = 已过新手期 */
  coldN: number | null;
  report: [string, string][] | null;
  rRange: string;
  rFrom: string;
  rTo: string;

  // ── 积分、提醒、体检
  game: Game;
  /** 体检报告：AI 读出的指标 [名称, 数值, 偏高/偏低/正常] 和计划调整建议 [怎么调, 依据]；adj = 每条建议采纳与否 */
  health: { name: string; at: string; adj: Record<number, 'ok' | 'no'>; items: [string, string, string][]; tips: [string, string][] } | null;

  // ── AI 对话
  /** AI 对话（新的在前）；chatId = 正在看的那次，空 = 新对话 */
  chats: ChatSession[];
  chatId: string;
  chatAgreed: boolean;

  // ── 临时（不保存）
  offline: boolean;
  toast: Toast | null;
  celebrate: Celebrate | null;
  undo: Undo | null;
}

/** 保存到手机里的字段 */
export const PERSIST_KEYS: (keyof AppState)[] = [
  'privacy', 'onboarded', 'welcomed', 'obStep', 'user', 'profile', 'api', 'quota', 'feat',
  'day', 'body', 'bodyBase', 'supp', 'qc', 'meals', 'mealId', 'mealSlot', 'recs', 'recBy', 'recSeen', 'ck', 'ckDays',
  'plan', 'sched', 'dayIdx', 'pick', 'wEx', 'wSets', 'wFin', 'wAI', 'wu', 'wuSkip', 'nxDec', 'prog', 'progAI', 'rej', 'rirSeen',
  'hxTracked', 'hEx', 'hxRg', 'bwRg', 'prRg', 'report', 'rRange', 'rFrom', 'rTo',
  'game', 'health', 'chats', 'chatId', 'chatAgreed'
];

/** 记录类字段（不进云端偏好快照，记录走正式接口） */
export const RECORD_KEYS: (keyof AppState)[] = ['meals', 'mealId', 'body', 'bodyBase', 'supp', 'qc', 'wSets', 'wFin', 'wEx', 'wAI', 'day', 'report', 'ck', 'ckDays', 'pick'];

export const emptySets = (): WorkSet[][] => Array.from({ length: 12 }, () => []);

/** 新用户的初始状态 */
export function initialState(): AppState {
  const quick = records.quickRanges(), streak = records.weekStreak(), tracked = Object.keys(records.hist);
  return {
    privacy: false, onboarded: false, welcomed: false, obStep: 0,
    user: { logged: false, nick: '', avatar: null },
    profile: { sex: '男', height: 175, weight: 65.2, age: 26, goal: 'cut', stepGoal: 8000 },
    api: { mode: 'builtin', url: 'https://api.deepseek.com', key: '', model: 'deepseek-flash' },
    quota: { day: '', used: 0 },
    feat: { ...DEFAULT_FEATURES }, remoteFeat: {},

    day: todayIso(),
    body: { water: 0, weight: null, bf: null, steps: null, sleep: null, cardio: null, waist: null, chest: null, arm: null },
    bodyBase: {},
    supp: { whey: false, creatine: false },
    qc: {}, meals: [], mealId: 1, mealSlot: '晚餐', recs: null, recBy: '', recSeen: [],
    ck: { done: false }, ckDays: [],

    plan: records.withLast(PLAN),
    sched: { mode: 'rec', days: [0, 2, 4] },
    dayIdx: 0, pick: null, wEx: 0, wSets: emptySets(), wFin: false, wAI: '',
    wu: {}, wuSkip: {}, nxDec: {}, prog: {}, progAI: {}, rej: {}, wRest: null, rirSeen: false,

    sess: records.sessionList(), hxTracked: tracked, hEx: tracked[0] || '平板卧推',
    hxRg: 'm3', bwRg: 'm1', prRg: 'all',
    coldN: records.workouts.length < 3 ? records.workouts.length : null,
    report: null, rRange: 'w', rFrom: quick[1][1], rTo: quick[1][2],

    game: {
      xp: 0, weeks: streak.weeks, best: streak.best, adj: 1, adjWhy: '', paused: false, remind: true, tRem: true, tTime: '19:00',
      pain: [], painLvl: 0, prot: false, rules: false
    },
    health: null,
    chats: [], chatId: '', chatAgreed: false,

    offline: false, toast: null, celebrate: null, undo: null
  };
}
