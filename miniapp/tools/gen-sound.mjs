// 把原型 cheer() 里 Web Audio 实时合成的音效离线渲染成 WAV（小程序没有 Web Audio 图）
// 噪声经带通滤波 250→3200 Hz 扫频（火箭升空），1.1 秒后接 C5-E5-G5-C6 三角波琶音。
import fs from 'node:fs';
const SR = 22050, DUR = 2.0, N = Math.floor(SR * DUR), out = new Float32Array(N);
// 指数包络：在若干时间点之间做指数插值（与 exponentialRampToValueAtTime 一致）
const env = (pts, t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
    if (t <= t1) return v0 * Math.pow(v1 / v0, (t - t0) / (t1 - t0));
  }
  return pts[pts.length - 1][1];
};
// 噪声 + 带通（RBJ 双二阶，Q=1，与 BiquadFilterNode 默认一致）
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const len = Math.floor(SR * 1.2);
let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
for (let i = 0; i < len; i++) {
  const t = i / SR, x = (rnd() * 2 - 1) * (1 - i / len);
  const f = 250 * Math.pow(3200 / 250, Math.min(t, 1.1) / 1.1), w = 2 * Math.PI * f / SR, al = Math.sin(w) / 2;
  const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * Math.cos(w), a2 = 1 - al;
  const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
  x2 = x1; x1 = x; y2 = y1; y1 = y;
  out[i] += y * env([[0, 0.0001], [0.2, 0.5], [1.2, 0.0001]], t);
}
[523.25, 659.25, 783.99, 1046.5].forEach((fr, k) => {
  const st = 1.1 + k * 0.09;
  for (let i = Math.floor(st * SR); i < Math.min(N, Math.floor((st + 0.55) * SR)); i++) {
    const t = i / SR - st, ph = (t * fr) % 1, tri = 4 * Math.abs(ph - 0.5) - 1;
    out[i] += tri * env([[0, 0.0001], [0.02, 0.3], [0.5, 0.0001]], t);
  }
});
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(out[i] * 32767))), 44 + i * 2);
fs.writeFileSync(new URL('../miniprogram/assets/cheer.wav', import.meta.url), buf);
console.log('✓ cheer.wav', buf.length, 'bytes');
