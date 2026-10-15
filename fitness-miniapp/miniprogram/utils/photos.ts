// 身体照片：只存在这台手机里（不上传）。按日期存，一天一张；对比时配上那天的体重、腰围、胸围、体脂
import { records } from '../store/records';
import { daysBetween, fromIso, toIso, today } from './date';
import { getPhotos, persistImage, savePhoto } from './device';

const keyOf = (iso: string) => `photo-${iso}`;
/** 旧版本的键（没有年份） */
const legacyKeyOf = (iso: string) => `posture-front-${iso.slice(5).replace('-', '')}`;

/** 某天的照片路径，没有时为空 */
export function photoOf(iso: string): string {
  const all = getPhotos();
  return all[keyOf(iso)] || all[legacyKeyOf(iso)] || '';
}

/** 拍 / 选一张照片存到某天（默认今天）。压缩到长边约 1080 px */
export function shootPhoto(iso = toIso(today())): Promise<string> {
  return new Promise((resolve, reject) => wx.chooseMedia({
    count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'],
    success: r => {
      const src = r.tempFiles[0].tempFilePath, done = (p: string) => { const path = persistImage(p); savePhoto(keyOf(iso), path); resolve(path); };
      wx.compressImage({ src, quality: 70, compressedWidth: 1080, success: (c: { tempFilePath: string }) => done(c.tempFilePath), fail: () => done(src) } as any);
    },
    fail: reject
  }));
}

/** 一次记录：[日期, 第几天, 体重, 腰围, 胸围, 体脂率]，缺的沿用上一次 */
export interface PhotoEntry { iso: string; day: number; w: number; waist: number; chest: number; bf: number; photo: string }

/** 有照片或有身体测量的日子（按日期升序） */
export function photoEntries(): PhotoEntry[] {
  const all = getPhotos(), dates = new Set<string>();
  Object.keys(all).forEach(k => {
    const m = /^photo-(\d{4}-\d{2}-\d{2})$/.exec(k) || null;
    if (m) dates.add(m[1]);
    const l = /^posture-front-(\d{2})(\d{2})$/.exec(k);
    if (l) { const t = today(); let d = new Date(t.getFullYear(), +l[1] - 1, +l[2]); if (d > t) d = new Date(t.getFullYear() - 1, +l[1] - 1, +l[2]); dates.add(toIso(d)); }
  });
  records.body.filter(b => b.waist != null || b.chest != null || b.bf != null).forEach(b => dates.add(b.date));
  const first = records.firstDay ? fromIso(records.firstDay) : today(), last: Record<string, number> = {};
  const B = records.body.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  let bi = 0;
  return [...dates].sort().map(iso => {
    while (bi < B.length && B[bi].date <= iso) {
      (['weight', 'waist', 'chest', 'bf'] as const).forEach(k => { const v = B[bi][k]; if (v != null) last[k] = Number(v); });
      bi++;
    }
    return { iso, day: Math.max(1, daysBetween(first, fromIso(iso)) + 1), w: last.weight || 0, waist: last.waist || 0, chest: last.chest || 0, bf: last.bf || 0, photo: photoOf(iso) };
  });
}
