// 训练、饮食、身体记录的云端同步。
// 写操作先进本地队列（存储里持久化），有网时按顺序发送；断网、小程序被关掉都不会丢，下次打开继续发。
// 服务端按客户端 ID 幂等，重复发送不会重复记录。
import { api, getSession, ApiError } from './request';

export interface SetDto { w: number; r: number; f: string }
export interface ExerciseDto { name: string; lo: number; hi: number; big: boolean; sets: SetDto[] }
export interface WorkoutDto { id?: string; clientId: string; date: string; dayName: string; planIndex: number; kcal: number; durationMin: number; exercises: ExerciseDto[] }
export interface MealDto { id?: string; clientId: string; date: string; slot: string; text: string; protein: number; kcal: number; source: string }
export interface BodyDayDto {
  date: string; weight: number | null; bf: number | null; steps: number | null; sleep: number | null; cardio: number | null;
  waist: number | null; chest: number | null; arm: number | null; neck: number | null; hip: number | null;
  water: number | null; energy: number | null; supp: Record<string, boolean> | null; pain: string[] | null; painLevel: number | null;
}

type Op =
  | { k: 'workout'; key: string; body: WorkoutDto }
  | { k: 'workoutDel'; key: string; cid: string }
  | { k: 'meal'; key: string; body: MealDto }
  | { k: 'mealDel'; key: string; cid: string }
  | { k: 'body'; key: string; body: BodyDayDto };

const QKEY = 'fit-queue';
let queue: Op[] = (() => { try { return wx.getStorageSync(QKEY) || []; } catch (e) { return []; } })();
let flushing: Promise<void> | null = null;
const save = () => { try { wx.setStorageSync(QKEY, queue); } catch (e) {} };

/** 同一条记录只保留最后一次操作（例如先存「估算中」再更新数值、或新增后又删除） */
function enqueue(op: Op) {
  queue = queue.filter(o => o.key !== op.key);
  queue.push(op);
  save();
  flush();
}

export const pending = () => queue.length;

export const saveWorkout = (w: WorkoutDto) => enqueue({ k: 'workout', key: 'w:' + w.clientId, body: w });
export const deleteWorkout = (cid: string) => enqueue({ k: 'workoutDel', key: 'w:' + cid, cid });
export const saveMeal = (m: MealDto) => enqueue({ k: 'meal', key: 'm:' + m.clientId, body: m });
export const deleteMeal = (cid: string) => enqueue({ k: 'mealDel', key: 'm:' + cid, cid });
export const saveBody = (b: BodyDayDto) => enqueue({ k: 'body', key: 'b:' + b.date, body: b });

async function send(op: Op) {
  switch (op.k) {
    case 'workout': return api('POST', '/api/workouts', op.body);
    case 'workoutDel': return api('DELETE', '/api/workouts/' + encodeURIComponent(op.cid));
    case 'meal': return api('POST', '/api/meals', op.body);
    case 'mealDel': return api('DELETE', '/api/meals/' + encodeURIComponent(op.cid));
    case 'body': return api('PUT', '/api/body', op.body);
  }
}

/** 按顺序发送队列；网络问题停下等下次，业务错误（数据不合规）丢弃这一条避免卡住整个队列 */
export function flush(): Promise<void> {
  if (flushing || !getSession()) return flushing || Promise.resolve();
  flushing = (async () => {
    while (queue.length) {
      const op = queue[0];
      try {
        await send(op);
      } catch (e) {
        const code = e instanceof ApiError ? e.code : -1;
        if (code === -1 || code === 401 || code >= 500 || code === 1003 || code === 2007) break; // 断网 / 未登录 / 服务异常 / 限流 / 未同意隐私：稍后重试
        console.warn('同步被拒绝，已丢弃', op.key, e);
      }
      queue = queue.filter(o => o !== op);
      save();
    }
  })().finally(() => { flushing = null; });
  return flushing;
}

/** 拉取全部记录（训练、身体 400 天；饮食 35 天，用于「常吃」和报告） */
export async function loadAll() {
  await flush();
  const [workouts, meals, body] = await Promise.all([
    api<WorkoutDto[]>('GET', '/api/workouts?days=400'),
    api<MealDto[]>('GET', '/api/meals?days=35'),
    api<BodyDayDto[]>('GET', '/api/body?days=400')
  ]);
  return { workouts, meals, body };
}
