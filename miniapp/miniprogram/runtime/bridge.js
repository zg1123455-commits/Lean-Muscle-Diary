// 页面桥接：设计稿逻辑 renderVals() 的结果 → 清洗成可 setData 的纯数据 → 只提交变化的字段；
// 视图事件 → 按 data-p 里的路径找回逻辑里的回调并调用（参数做成浏览器事件的样子）。
const { VNODE } = require('./dc.js');
const { resolveCss } = require('./color.js');
const { wrapFile, persistImage } = require('./shims.js');

const FN = 'fn:';

// ── 字符串里的颜色换算带缓存（同样的字符串每帧都会出现）
const cssCache = new Map();
function css(s) {
  if (s.indexOf('var(--color') < 0 && s.indexOf('color-mix(') < 0 && s.indexOf('oklch(') < 0) return s;
  let r = cssCache.get(s);
  if (r === undefined) {
    try { r = resolveCss(s, true); } catch (e) { r = s; }
    if (cssCache.size > 5000) cssCache.clear();
    cssCache.set(s, r);
  }
  return r;
}

// ── React 样式对象 → 内联样式字符串
const UNITLESS = new Set(['opacity', 'zIndex', 'fontWeight', 'lineHeight', 'flex', 'flexGrow', 'flexShrink', 'order', 'zoom']);
const kebab = k => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()));
function styleStr(st) {
  if (!st) return '';
  if (typeof st === 'string') return css(st);
  return Object.keys(st).filter(k => st[k] != null && st[k] !== '').map(k => {
    let v = st[k];
    if (typeof v === 'number' && !UNITLESS.has(k) && !k.startsWith('--')) v = v + 'px';
    return kebab(k) + ':' + css(String(v));
  }).join(';');
}

// ── SVG 虚拟节点 → data URI（小程序 WXML 不支持内联 SVG）
const SVG_ATTR = { strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin', strokeDasharray: 'stroke-dasharray', strokeDashoffset: 'stroke-dashoffset', textAnchor: 'text-anchor', fontSize: 'font-size', fontWeight: 'font-weight' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function svgMarkup(n, color) {
  if (n == null || typeof n !== 'object') return n == null ? '' : esc(n);
  const attrs = Object.keys(n.p).filter(k => k !== 'style' && k !== 'onClick').map(k => {
    let v = n.p[k];
    if (v === 'currentColor') v = color;
    return ` ${SVG_ATTR[k] || k}="${esc(css(String(v)))}"`;
  }).join('');
  const st = n.t === 'svg' ? '' : styleStr(n.p.style);
  return `<${n.t}${n.t === 'svg' ? ' xmlns="http://www.w3.org/2000/svg"' : ''}${attrs}${st ? ` style="${esc(st)}"` : ''}>${n.c.map(c => svgMarkup(c, color)).join('')}</${n.t}>`;
}

function vnode(n, path) {
  const p = n.p || {}, k = n.k == null ? '' : String(n.k);
  if (n.t === 'svg') {
    const st = Object.assign({}, p.style || {}), color = css(st.color || 'var(--color-text)');
    delete st.color;
    const sz = { width: p.width, height: p.height };
    return { t: 'img', k, src: 'data:image/svg+xml,' + encodeURIComponent(svgMarkup(n, color)), s: styleStr(Object.assign({ display: 'block', flex: 'none' }, sz, st)) };
  }
  if (n.t === 'img') return { t: 'img', k, src: p.src, m: 'aspectFill', s: styleStr(p.style) };
  if (n.t === 'cam') return { t: 'cam', k, s: 'position:absolute;top:0;left:0;width:100%;height:100%' };
  if (n.t === 'wave') return { t: 'wave', k, talk: !!p.talk };
  const kids = n.c.map((c, i) => (c && typeof c === 'object' && c[VNODE] ? vnode(c, `${path}.c.${i}`) : { t: 'x', k: String(i), v: c == null ? '' : css(String(c)) }));
  let s = styleStr(p.style);
  if (n.t === 'frag') s = 'display:contents';
  if (n.t === 'button') s = 'display:inline-flex;align-items:center;justify-content:center;text-align:center;' + s;
  return { t: 'v', k, s, tap: typeof p.onClick === 'function' ? `${FN}${path}.p.onClick` : '', c: kids };
}

// ── 整体清洗：函数 → 'fn:路径'，元素 → 渲染树，字符串里的颜色 → 具体值
function san(v, path) {
  if (v == null) return null;
  const t = typeof v;
  if (t === 'function') return FN + path;
  if (t === 'string') return css(v);
  if (t !== 'object') return v;
  if (v[VNODE]) return vnode(v, path);
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map((x, i) => san(x, path + '.' + i));
  const o = {};
  for (const k in v) o[k] = san(v[k], path ? path + '.' + k : k);
  return o;
}

function lookup(root, p) {
  if (!p || typeof p !== 'string' || p.indexOf(FN) !== 0) return null;
  let cur = root;
  for (const k of p.slice(FN.length).split('.')) { if (cur == null) return null; cur = cur[k]; }
  return typeof cur === 'function' ? cur : null;
}

function createBridge(page, logic, opts = {}) {
  let raw = {}, prev = {};
  const rt = {};
  let rect = null, chatN = -1;

  function render() {
    raw = logic.renderVals();
    if (opts.decorate) opts.decorate(raw);
    const next = {}, patch = {};
    for (const k in raw) next[k] = san(raw[k], k);
    for (const k in next) {
      const j = JSON.stringify(next[k]);
      if (prev[k] !== j) { patch[k] = next[k]; prev[k] = j; }
    }
    // 聊天区有新消息时滚到底
    const n = (raw.chatMsgs || []).length + (raw.chatBusy ? 1 : 0);
    if (n !== chatN) { chatN = n; patch.rtChatTop = 1e6 + n; }
    if (Object.keys(patch).length) page.setData(patch, () => { if (!rect && raw.tabOn) measure(); });
  }

  function measure() {
    wx.createSelectorQuery().in(page).select('#ptr0').boundingClientRect(r => { if (r) rect = r; }).exec();
  }

  function call(p, ev) {
    const fn = lookup(raw, p);
    if (!fn) return;
    try {
      const r = fn(ev);
      if (r && typeof r.catch === 'function') r.catch(e => console.error(e));
    } catch (e) { console.error('处理事件出错', p, e); }
  }

  const fake = (extra) => Object.assign({ stopPropagation() {}, preventDefault() {} }, extra);
  const ptr = (e) => {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || {};
    const r = rect || { left: 0, top: 0, width: 1, height: 1 };
    return fake({ clientX: t.clientX, clientY: t.clientY, pointerId: 1, currentTarget: { getBoundingClientRect: () => r, offsetWidth: r.width, setPointerCapture() {} } });
  };

  const handlers = {
    evOn(e) { call(e.currentTarget.dataset.p, fake({ currentTarget: e.currentTarget, target: e.target })); },
    evIn(e) { call(e.currentTarget.dataset.p, fake({ target: { value: String(e.detail.value) } })); },
    evKey(e) { call(e.currentTarget.dataset.k, fake({ key: 'Enter', nativeEvent: { isComposing: false } })); },
    evPd(e) { if (!rect) { measure(); return; } call(e.currentTarget.dataset.pd, ptr(e)); },
    evPm(e) { if (rect) call(e.currentTarget.dataset.pm, ptr(e)); },
    evPu(e) { call(e.currentTarget.dataset.pu, ptr(e)); },
    evV(e) { call(e.detail.p, fake({})); },
    evAvatar(e) {
      const path = e.detail.avatarUrl;
      if (path) call(e.currentTarget.dataset.p, fake({ target: { files: [wrapFile({ path, type: 'image/jpeg' })], value: '' } }));
    },
    evFile(e) {
      const { p, accept, capture } = e.currentTarget.dataset;
      const done = f => call(p, fake({ target: { files: [wrapFile(f)], value: '' } }));
      if (/image/.test(accept) && !/pdf/.test(accept)) {
        wx.chooseMedia({
          count: 1, mediaType: ['image'], sizeType: ['compressed'], sourceType: capture ? ['camera'] : ['album', 'camera'],
          success: r => { const f = r.tempFiles[0]; done({ path: f.tempFilePath, size: f.size, type: 'image/jpeg' }); }
        });
        return;
      }
      const ext = accept.split(',').map(s => s.trim()).filter(s => s.startsWith('.')).map(s => s.slice(1));
      const pick = () => wx.chooseMessageFile({
        count: 1, type: 'file', extension: ext,
        success: r => { const f = r.tempFiles[0]; done({ path: f.path, name: f.name, size: f.size, type: /\.json$/i.test(f.name) ? 'application/json' : /\.pdf$/i.test(f.name) ? 'application/pdf' : '' }); }
      });
      if (/image/.test(accept)) {
        wx.showActionSheet({ itemList: ['从相册选图片', '从聊天记录选文件'], success: r => (r.tapIndex === 0 ? wx.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['compressed'], success: m => { const f = m.tempFiles[0]; done({ path: f.tempFilePath, size: f.size, type: 'image/jpeg' }); } }) : pick()) });
      } else pick();
    },
    evSlot(e) {
      const id = e.currentTarget.dataset.id;
      if (!id || opts.slotReadonly && opts.slotReadonly(id)) return;
      wx.chooseMedia({
        count: 1, mediaType: ['image'], sizeType: ['compressed'],
        success: r => {
          const saved = persistImage(r.tempFiles[0].tempFilePath), slots = Object.assign({}, page.data.rtSlots, { [id]: saved });
          page.setData({ rtSlots: slots });
          if (opts.onSlots) opts.onSlots(slots);
        }
      });
    }
  };

  return { render, handlers, measure, setRt(o) { Object.assign(rt, o); page.setData(o); }, raw: () => raw };
}

module.exports = { createBridge, styleStr, san };
