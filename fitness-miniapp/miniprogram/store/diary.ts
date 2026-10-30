// 手记：写、改、删、AI 整理。先存本机记录，再进上传队列（和训练、饮食一样，断网不丢）
import { askAi, parseJson } from '../services/ai';
import { cacheRecords, DEVICE_ID } from '../services/record-sync';
import * as queue from '../services/sync-queue';
import { DIARY_SYS } from '../utils/prompts';
import { records } from './records';
import type { DiaryRecord } from './records';

/** AI 只能从这几个标签里选 */
export const DIARY_TAGS = ['睡眠', '疲劳', '酸痛', '饮食', '情绪', '训练状态', '伤痛'];
/** 心情 0–4 */
export const MOODS = ['😣', '😕', '😐', '🙂', '😄'];
export const DIARY_MAX = 500;

export const newDiaryId = () => `${DEVICE_ID}-d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function saveDiary(d: DiaryRecord): void {
  const clean: DiaryRecord = { ...d, text: d.text.trim().slice(0, DIARY_MAX), tags: d.tags.filter(t => DIARY_TAGS.includes(t)).slice(0, 4) };
  records.upsertDiary(clean);
  queue.saveDiary(clean);
  cacheRecords();
}

export function removeDiary(cid: string): void {
  records.removeDiary(cid);
  queue.deleteDiary(cid);
  cacheRecords();
}

/** 让 AI 整理一条手记：标签、一句总结、一条建议；含「伤痛」时建议后面补一句就医提醒 */
export async function tidyDiary(d: DiaryRecord): Promise<DiaryRecord> {
  const t = await askAi({ scene: 'diary_tidy', system: DIARY_SYS, messages: [{ role: 'user', content: d.text }] });
  const j = parseJson<{ tags?: unknown[]; summary?: string; advice?: string }>(t);
  const tags = (j.tags || []).map(String).filter(x => DIARY_TAGS.includes(x)).slice(0, 3);
  let advice = String(j.advice || '').slice(0, 120);
  if (tags.includes('伤痛') && !/就医|医生/.test(advice)) advice += '（疼痛持续或加重请就医）';
  const next = { ...d, tags, summary: String(j.summary || '').slice(0, 100) || null, advice: advice || null };
  saveDiary(next);
  return next;
}
