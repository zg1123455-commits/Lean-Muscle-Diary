// 导出与备份：导出 Excel 可打开的 CSV（全部训练、饮食、身体记录）、备份到 JSON 文件、从备份恢复
import { getState, setState } from '../store/index';
import { records } from '../store/records';
import type { BodyRecord, DiaryRecord, MealRecord, WorkoutRecord } from '../store/records';
import { PERSIST_KEYS, RECORD_KEYS } from '../store/state';
import type { AppState } from '../store/state';
import { BODY_FIELDS } from '../utils/constants';
import { todayIso } from '../utils/date';
import { exportFile } from '../utils/device';
import { refreshDerived } from './boot';
import { cacheRecords } from './record-sync';
import * as queue from './sync-queue';

const csvCell = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const csvRow = (cells: unknown[]) => cells.map(csvCell).join(',');

/** 导出 CSV，返回提示文字 */
export function exportCsv(): string {
  const L = [csvRow(['训练记录']), csvRow(['日期', '类型', '动作', '重量 kg', '次数', '感受'])];
  records.workouts.forEach(w => w.exercises.forEach(e => e.sets.forEach(x => L.push(csvRow([w.date, w.dayName + '日', e.name, x.w || '自重', x.r, x.f])))));
  L.push('', csvRow(['饮食记录']), csvRow(['日期', '餐次', '内容', '蛋白质 g', '热量 kcal', '来源']));
  records.meals.forEach(m => L.push(csvRow([m.date, m.slot, m.text, m.protein, m.kcal, m.source])));
  const keys = Object.keys(BODY_FIELDS) as (keyof BodyRecord)[];
  L.push('', csvRow(['身体数据']), csvRow(['日期', ...keys.map(k => `${BODY_FIELDS[k][0]} ${BODY_FIELDS[k][1]}`), '喝水 ml']));
  records.body.forEach(b => L.push(csvRow([b.date, ...keys.map(k => b[k] as unknown), b.water])));
  exportFile(`健身记录-${todayIso()}.csv`, '﻿' + L.join('\r\n'));
  return `已导出 ${records.workouts.length} 次训练、${records.meals.length} 条饮食、${records.body.length} 天身体数据。用 Excel 或 WPS 打开。`;
}

/** 备份全部设置和记录（不含 API Key） */
export function exportBackup(): string {
  const s = getState(), prefs: Record<string, unknown> = {};
  PERSIST_KEYS.filter(k => !RECORD_KEYS.includes(k)).forEach(k => { prefs[k] = s[k]; });
  prefs.api = { ...s.api, key: '' };
  const data = { v: 2, at: todayIso(), prefs, records: { workouts: records.workouts, meals: records.meals, body: records.body, diary: records.diary } };
  exportFile(`健身助手备份-${todayIso()}.json`, JSON.stringify(data));
  return '备份已生成，发到「文件传输助手」或保存到手机。备份里不含 API Key，恢复后需要重新填。';
}

/** 从备份文件恢复：设置直接覆盖；记录按 clientId / 日期合并，本机没有的补传到服务器 */
export function importBackup(text: string): string {
  const j = JSON.parse(text);
  if (!j || j.v !== 2 || !j.prefs || !j.records) throw new Error('不是有效的备份');
  const prefs = j.prefs as Partial<AppState>, keep = getState();
  PERSIST_KEYS.forEach(k => { if (RECORD_KEYS.includes(k)) delete (prefs as any)[k]; });
  prefs.api = { ...keep.api, ...(prefs.api || {}), key: keep.api.key };
  const R = j.records as { workouts: WorkoutRecord[]; meals: MealRecord[]; body: BodyRecord[]; diary?: DiaryRecord[] };
  const hasW = new Set(records.workouts.map(w => w.clientId)), hasM = new Set(records.meals.map(m => m.clientId)), hasB = new Set(records.body.map(b => b.date)), hasD = new Set(records.diary.map(d => d.clientId));
  const nw = (R.workouts || []).filter(w => w && w.clientId && !hasW.has(w.clientId));
  const nm = (R.meals || []).filter(m => m && m.clientId && !hasM.has(m.clientId));
  const nb = (R.body || []).filter(b => b && b.date && !hasB.has(b.date));
  const nd = (R.diary || []).filter(d => d && d.clientId && !hasD.has(d.clientId));
  records.setAll({ workouts: [...records.workouts, ...nw], meals: [...records.meals, ...nm], body: [...records.body, ...nb], diary: [...records.diary, ...nd] });
  nw.forEach(w => queue.saveWorkout(w));
  nm.forEach(m => queue.saveMeal(m));
  nb.forEach(b => queue.saveBody(b));
  nd.forEach(d => queue.saveDiary(d));
  cacheRecords();
  setState(prefs);
  refreshDerived();
  return `已从备份恢复 · 新增 ${nw.length} 次训练、${nm.length} 条饮食、${nb.length} 天身体数据、${nd.length} 条手记`;
}
