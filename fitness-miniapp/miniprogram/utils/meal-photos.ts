// 饮食相册：拍照记餐时的照片只存在这台手机里（不另外上传），和那一餐关联；最多留 300 张，超出删最早的
import type { Meal } from '../store/state';

const KEY = 'fit-meal-photos';
const MAX = 300;

/** 相册里的一张：那一餐的 ID、日期、餐次、吃了什么、本地图片路径、当时的估算 */
export interface MealPhoto { id: string; date: string; slot: string; text: string; path: string; p: number | null; kcal: number | null; fiber?: number | null }

export function mealPhotos(): MealPhoto[] {
  try { const v = wx.getStorageSync(KEY); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function removeFile(path: string) {
  try { wx.getFileSystemManager().unlinkSync(path); } catch (e) { /* 文件已经不在了 */ }
}

/** 记一餐时存照片 */
export function addMealPhoto(id: string, date: string, m: Meal, path: string): void {
  const all = [{ id, date, slot: m.slot, text: m.text, path, p: m.p, kcal: m.kcal, fiber: m.fiber ?? null }, ...mealPhotos().filter(x => x.id !== id)];
  all.slice(MAX).forEach(x => removeFile(x.path));
  try { wx.setStorageSync(KEY, all.slice(0, MAX)); } catch (e) { /* 存不下时这张只在本次可见 */ }
}

/** 这一餐的估算更新了（AI 返回后），相册里的说明跟着改 */
export function updateMealPhoto(id: string, m: Meal): void {
  const all = mealPhotos(), x = all.find(y => y.id === id);
  if (!x) return;
  Object.assign(x, { text: m.text, p: m.p, kcal: m.kcal, fiber: m.fiber ?? null });
  try { wx.setStorageSync(KEY, all); } catch (e) { /* 忽略 */ }
}

/** 从相册删掉一张（饮食记录保留） */
export function removeMealPhoto(id: string): void {
  const all = mealPhotos(), x = all.find(y => y.id === id);
  if (x) removeFile(x.path);
  try { wx.setStorageSync(KEY, all.filter(y => y.id !== id)); } catch (e) { /* 忽略 */ }
}
