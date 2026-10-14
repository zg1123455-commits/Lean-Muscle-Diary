// 颜色解析：把设计稿里的 oklch()、color-mix()、var(--color-*) 换算成小程序可用的 hex / rgba。
// 构建期（tools/dc2wxml.mjs）和运行期（setData 前清洗数据）共用这一份实现，保证两边结果一致。

// Nocturne 设计系统令牌（_ds/nocturne-*/styles.css）
const BASE = {
  '--color-bg': '#161826',
  '--color-surface': '#232532',
  '--color-text': '#e9e9ed',
  '--color-accent': '#9184d9',
  '--color-accent-2': '#a7a1db',
  '--color-divider': 'color-mix(in srgb, #e9e9ed 16%, transparent)',
  '--color-neutral-100': '#f3f5fe',
  '--color-neutral-200': '#e4e7f5',
  '--color-neutral-300': '#cfd3e5',
  '--color-neutral-400': '#b2b6ca',
  '--color-neutral-500': '#9397ab',
  '--color-neutral-600': '#75798c',
  '--color-neutral-700': '#595d6c',
  '--color-neutral-800': '#3f424d',
  '--color-neutral-900': '#292b31',
  '--color-accent-100': '#f5f4ff',
  '--color-accent-200': '#e7e5fe',
  '--color-accent-300': '#d2cefd',
  '--color-accent-400': '#b5abfc',
  '--color-accent-500': '#968ae0',
  '--color-accent-600': '#796cbf',
  '--color-accent-700': '#5d5294',
  '--color-accent-800': '#423a6a',
  '--color-accent-900': '#2b2741'
};

// 原型 v12 在 :root 里的覆盖（原样保留 oklch 写法，换算交给 toHex）
const V12 = {
  '--color-accent-100': 'oklch(0.97 0.06 128)',
  '--color-accent-200': 'oklch(0.94 0.14 128)',
  '--color-accent-300': 'oklch(0.91 0.19 128)',
  '--color-accent-400': 'oklch(0.9 0.22 128)',
  '--color-accent-500': 'oklch(0.89 0.23 128)',
  '--color-accent': 'oklch(0.89 0.23 128)',
  '--color-accent-600': 'oklch(0.78 0.21 128)',
  '--color-accent-700': 'oklch(0.5 0.13 128)',
  '--color-accent-800': 'oklch(0.36 0.08 128)',
  '--color-accent-900': 'oklch(0.27 0.05 128)',
  '--color-on-accent': 'oklch(0.2 0.03 128)',
  '--color-bg': 'oklch(0.17 0.008 250)',
  '--color-surface': 'oklch(0.22 0.01 250)',
  '--color-neutral-500': 'oklch(0.66 0.01 250)',
  '--color-neutral-400': 'oklch(0.74 0.01 250)'
};

const clamp01 = x => Math.min(1, Math.max(0, x));
const gammaEnc = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
const gammaDec = x => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));

function oklabToLinear(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}
function linearToOklab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}
const inGamut = rgb => rgb.every(x => x >= -1e-4 && x <= 1 + 1e-4);

// CSS Color 4 的 sRGB 色域映射：降低色度直到落入 sRGB（与浏览器显示一致）
function oklchToSrgb(L, C, H) {
  if (L >= 1) return [1, 1, 1];
  if (L <= 0) return [0, 0, 0];
  const hr = H * Math.PI / 180;
  const lin = c => oklabToLinear(L, c * Math.cos(hr), c * Math.sin(hr));
  const enc = c => c.map(x => clamp01(gammaEnc(x)));
  const origin = lin(C);
  if (inGamut(origin)) return enc(origin);
  const JND = 0.02, EPS = 1e-4;
  const clip = c => c.map(clamp01);
  const dE = (c1, c2) => {
    const p = linearToOklab(...c1), q = linearToOklab(...c2);
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  let clipped = clip(origin);
  if (dE(clipped, origin) < JND) return enc(clipped);
  let lo = 0, hi = C, loInGamut = true;
  while (hi - lo > EPS) {
    const mid = (lo + hi) / 2, cur = lin(mid);
    if (loInGamut && inGamut(cur)) { lo = mid; continue; }
    clipped = clip(cur);
    const e = dE(clipped, cur);
    if (e < JND) {
      if (JND - e < EPS) break;
      loInGamut = false;
      lo = mid;
    } else hi = mid;
  }
  return enc(clipped);
}

// 颜色统一表示为 [r, g, b, a]，r/g/b 为 0–1 的 sRGB（伽马编码）
function parseColor(str, vars) {
  const s = String(str).trim();
  if (s === 'transparent') return [0, 0, 0, 0];
  let m;
  if ((m = /^var\((--[\w-]+)\)$/.exec(s))) {
    const v = vars[m[1]];
    if (v == null) throw new Error('未知颜色变量 ' + m[1]);
    return parseColor(v, vars);
  }
  if ((m = /^#([0-9a-f]{3,8})$/i.exec(s))) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map(c => c + c).join('');
    const n = i => parseInt(h.slice(i, i + 2), 16) / 255;
    return [n(0), n(2), n(4), h.length === 8 ? n(6) : 1];
  }
  if ((m = /^rgba?\(([^)]+)\)$/i.exec(s))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [p[0] / 255, p[1] / 255, p[2] / 255, p[3] == null ? 1 : p[3]];
  }
  if ((m = /^oklch\(([^)]+)\)$/i.exec(s))) {
    const p = m[1].split(/[\s/]+/).filter(Boolean).map(x => (x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x)));
    return [...oklchToSrgb(p[0], p[1], p[2]), p[3] == null ? 1 : p[3]];
  }
  if (/^color-mix\(/i.test(s)) return mix(s.slice(s.indexOf('(') + 1, -1), vars);
  throw new Error('无法解析颜色 ' + s);
}

// 按最外层逗号切分（忽略括号内的逗号）
function splitTop(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(s.slice(start, i).trim()); start = i + 1; }
  }
  out.push(s.slice(start).trim());
  return out;
}

// color-mix(in srgb, A p%, B q%)：预乘 alpha 插值，与浏览器一致
function mix(args, vars) {
  const parts = splitTop(args);
  if (!/^in\s+srgb$/i.test(parts[0])) throw new Error('只支持 in srgb：' + parts[0]);
  const one = t => {
    const m = /^(.*?)\s+([\d.]+)%$/.exec(t);
    return m ? [m[1], parseFloat(m[2]) / 100] : [t, null];
  };
  let [c1, p1] = one(parts[1]), [c2, p2] = one(parts[2]);
  if (p1 == null && p2 == null) p1 = p2 = 0.5;
  else if (p1 == null) p1 = 1 - p2;
  else if (p2 == null) p2 = 1 - p1;
  const sum = p1 + p2, A = parseColor(c1, vars), B = parseColor(c2, vars);
  const w1 = p1 / sum, w2 = p2 / sum, a = A[3] * w1 + B[3] * w2;
  const ch = i => (a ? (A[i] * A[3] * w1 + B[i] * B[3] * w2) / a : 0);
  return [ch(0), ch(1), ch(2), a * Math.min(1, sum)];
}

function format([r, g, b, a]) {
  const R = Math.round(r * 255), G = Math.round(g * 255), B = Math.round(b * 255);
  if (a >= 0.9995) return '#' + [R, G, B].map(x => x.toString(16).padStart(2, '0')).join('');
  return `rgba(${R},${G},${B},${Math.round(a * 1000) / 1000})`;
}

// 最终令牌表：基础系统 + v12 覆盖，全部换算为具体颜色
const TOKENS = (() => {
  const raw = Object.assign({}, BASE, V12), out = {};
  Object.keys(raw).forEach(k => { out[k] = format(parseColor(raw[k], raw)); });
  return out;
})();

// 找到 fn( 开头的完整调用（配对括号），返回替换后的字符串
function replaceCalls(str, name, fn) {
  let out = '', i = 0;
  const lower = str.toLowerCase(), key = name + '(';
  for (;;) {
    const j = lower.indexOf(key, i);
    if (j < 0) return out + str.slice(i);
    let depth = 0, k = j + name.length;
    for (; k < str.length; k++) {
      if (str[k] === '(') depth++;
      else if (str[k] === ')' && --depth === 0) break;
    }
    out += str.slice(i, j) + fn(str.slice(j, k + 1));
    i = k + 1;
  }
}

// 运行期/构建期：把字符串里的 color-mix()、oklch() 换算掉；all=true 时连 var(--color-*) 也替换（SVG 图片里用不了 CSS 变量）
function resolveCss(str, all) {
  if (typeof str !== 'string') return str;
  let s = str;
  if (s.indexOf('color-mix(') >= 0) s = replaceCalls(s, 'color-mix', m => format(parseColor(m, TOKENS)));
  if (s.indexOf('oklch(') >= 0) s = replaceCalls(s, 'oklch', m => format(parseColor(m, TOKENS)));
  if (all && s.indexOf('var(--color') >= 0) s = s.replace(/var\((--color-[\w-]+)\)/g, (m, k) => TOKENS[k] || m);
  return s;
}

module.exports = { TOKENS, resolveCss, parseColor, format };
