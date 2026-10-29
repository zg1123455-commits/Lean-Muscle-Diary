// 「进步 → AI 分析」报告存成图片：在页面里的 2d canvas 上画一张长图，导出临时文件后由调用方存到相册
import { C } from './colors';

export interface ReportShot {
  title: string;
  date: string;
  stats: { l: string; v: string }[];
  secs: { h: string; t: string }[];
  note: string;
}

const W = 375, PAD = 24, CW = W - PAD * 2;
const FONT = '"PingFang SC", "Helvetica Neue", sans-serif';

/** 按字宽折行（中文逐字、保留原有换行） */
function wrapLines(ctx: any, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const drawParagraph of String(text).split('\n')) {
    let line = '';
    for (const ch of drawParagraph) {
      if (line && ctx.measureText(line + ch).width > maxW) { out.push(line); line = ch; } else line += ch;
    }
    out.push(line);
  }
  return out;
}

type Op = (ctx: any) => void;

/** 排版：返回绘制步骤和总高度（同一个 ctx 先量后画） */
function layout(ctx: any, d: ReportShot): { ops: Op[]; h: number } {
  const ops: Op[] = [];
  let y = 36;
  const drawText = (s: string, x: number, size: number, color: string, weight = 400) => {
    const yy = y;
    ops.push(c => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.fillText(s, x, yy); });
  };
  const para = (s: string, size: number, lh: number, color: string, weight = 400, x = PAD, w = CW) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    for (const l of wrapLines(ctx, s, w)) { drawText(l, x, size, color, weight); y += lh; }
  };

  para('薄肌日记 · AI 分析', 12, 20, C.accent200, 500);
  y += 6;
  para(d.title, 22, 30, C.text, 600);
  para(d.date, 13, 20, C.n400);
  y += 18;

  // 三格数字
  const n = Math.max(d.stats.length, 1), cw = CW / n, top = y;
  d.stats.forEach((s, i) => {
    const x = PAD + i * cw;
    y = top; para(s.l, 12, 18, C.n500, 400, x, cw - 8);
    y = top + 20; para(s.v, 17, 24, C.text, 600, x, cw - 8);
  });
  y = top + 52;

  for (const s of d.secs) {
    y += 14;
    const yy = y;
    ops.push(c => { c.fillStyle = C.accent; c.fillRect(PAD, yy - 9, 12, 2); });
    para(s.h, 15, 22, C.accent200, 600, PAD + 20, CW - 20);
    y += 4;
    para(s.t, 14, 23, C.n300);
  }

  y += 16;
  para(d.note, 12, 19, C.n500);
  y += 12;
  const ly = y;
  ops.push(c => { c.fillStyle = C.divider; c.fillRect(PAD, ly, CW, 1); });
  y += 28;
  para('微信搜索「薄肌日记」小程序 · 记训练、算饮食、看进步', 12, 18, C.n500);
  return { ops, h: y + 12 };
}

/** 画好并导出临时图片路径。canvas 为页面里 <canvas type="2d"> 的节点 */
export function renderReport(canvas: any, d: ReportShot): Promise<string> {
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';
  const { ops, h } = layout(ctx, d);
  // 清晰度 3 倍，长报告时降低倍数，保证画布不超过 4096 像素高
  const S = Math.max(1, Math.min(3, 4096 / h));
  canvas.width = Math.round(W * S);
  canvas.height = Math.round(h * S); // 改尺寸会重置画布状态
  ctx.scale(S, S);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, h);
  ops.forEach(op => op(ctx));
  return new Promise((resolve, reject) => wx.canvasToTempFilePath({
    canvas, fileType: 'png',
    success: r => resolve(r.tempFilePath),
    fail: e => reject(new Error(e.errMsg))
  }));
}
