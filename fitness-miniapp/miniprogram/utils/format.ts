// 数字、日期的显示格式

/** 保留 1 位小数，去掉多余的 0：65.20 → "65.2"，60 → "60" */
export const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/** 带正负号的 1 位小数（负号用全角减号）：+1.5 / −0.3 / 0 */
export const signed = (v: number): string => (v > 0 ? '+' : v < 0 ? '−' : '') + f1(Math.abs(v));

/** 千分位：6420 → "6,420"（部分机型的 toLocaleString 不加千分位，这里自己算） */
export const thousands = (v: number): string => {
  const n = Math.round(v), s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? '-' + s : s;
};

/** 重量显示：0 = 自重 */
export const weightText = (w: number): string => (w ? f1(w) : '自重');

/** 去掉 AI 回复里的 Markdown 标记（界面只显示纯文本） */
export const stripMarkdown = (t: string): string =>
  String(t).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/`+/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '· ').replace(/\n{3,}/g, '\n\n').trim();

/** 限制整数范围 */
export const clampInt = (v: unknown, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));

/** 2.5 kg 取整 */
export const round25 = (w: number): number => Math.round(w / 2.5) * 2.5;
