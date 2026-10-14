// 把 claude.ai/design 导出的原型（*.dc.html）机械转换成原生小程序页面。
// 目的：界面和交互与设计稿保持一模一样——模板逐节点转换，逻辑脚本原样抽取，只对浏览器专有 API 打补丁。
//
// 输入：设计稿 .dc.html（默认 ../design/健身助手 原型 v12.dc.html）
// 输出：
//   miniprogram/pages/app/app.wxml      页面结构
//   miniprogram/pages/app/gen.wxss      按压态 class、动画关键帧
//   miniprogram/pages/app/svg.wxs       动态 SVG → data URI 的 WXS 函数
//   miniprogram/proto/logic.js          原型逻辑脚本（CommonJS 包装 + 补丁）
//   miniprogram/styles/tokens.wxss      设计令牌（oklch 已换算）
//
// 用法：node tools/dc2wxml.mjs [设计稿路径]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseDocument } from 'htmlparser2';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MP = path.join(ROOT, 'miniprogram');
const { TOKENS, resolveCss } = require(path.join(MP, 'runtime/color.js'));

const SRC = path.resolve(process.argv[2] || path.join(ROOT, '../design/健身助手 原型 v12.dc.html'));
const html = fs.readFileSync(SRC, 'utf8');
const warnings = [];
const warn = m => warnings.push(m);

// ───────────────────────── 1. 解析模板 ─────────────────────────
const doc = parseDocument(html, { lowerCaseAttributeNames: false, lowerCaseTags: false, recognizeSelfClosing: true, decodeEntities: true });
const find = (n, pred) => {
  if (pred(n)) return n;
  for (const c of n.children || []) { const r = find(c, pred); if (r) return r; }
  return null;
};
const xImport = find(doc, n => n.name === 'x-import');
if (!xImport) throw new Error('找不到 <x-import> 手机画框');
const phone = (xImport.children || []).find(n => n.type === 'tag');
const kids = n => (n.children || []).filter(c => c.type === 'tag' || (c.type === 'text' && c.data.trim()));

// 值为「元素」的绑定（逻辑里用 React.createElement 生成），交给 <vnode> 组件渲染
const VNODE_KEYS = new Set(['camFlash', 'camImgEl', 'camScan', 'camView', 'celebrateEl', 'gFlame', 'gsNumEl', 'toastEl', 'vcCaret', 'vcRings', 'vcWave', 'x.spin']);

const BIND_RE = /\{\{\s*([^}]+?)\s*\}\}/g;
const onlyBinding = s => { const m = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/.exec(s || ''); return m ? m[1] : null; };
const tidy = s => String(s).replace(BIND_RE, (m, e) => `{{${e}}}`);
const escText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => String(s).replace(/"/g, "'");

// ───────────────────────── 2. 样式处理 ─────────────────────────
function splitDecls(style) {
  const out = [];
  let depth = 0, start = 0, br = 0;
  for (let i = 0; i < style.length; i++) {
    const c = style[i];
    if (c === '{' && style[i + 1] === '{') br++;
    if (c === '}' && style[i + 1] === '}') br = Math.max(0, br - 1);
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ';' && depth === 0 && br === 0) { out.push(style.slice(start, i)); start = i + 1; }
  }
  out.push(style.slice(start));
  return out.map(d => d.trim()).filter(Boolean).map(d => { const k = d.indexOf(':'); return [d.slice(0, k).trim(), d.slice(k + 1).trim()]; });
}
const DROP_PROPS = new Set(['cursor', 'text-wrap', 'color-scheme', 'accent-color']);
function convStyle(style, { important = false } = {}) {
  if (!style) return '';
  const decls = [];
  for (let [k, v] of splitDecls(style)) {
    if (DROP_PROPS.has(k)) continue;
    // color-mix/oklch 静态换算；参数里有绑定的无法在编译期算，提示人工处理
    if (/color-mix\(|oklch\(/.test(v)) {
      if (v.includes('{{')) warn(`样式里 color-mix 含绑定，未换算：${k}:${v}`);
      else v = resolveCss(v);
    }
    // 老版本 WebView 不认 inset 简写，展开
    if (k === 'inset') {
      const p = v.split(/\s+/), [t, r = t, b = t, l = r] = p;
      decls.push(['top', t], ['right', r], ['bottom', b], ['left', l]);
      continue;
    }
    decls.push([k, v]);
  }
  return decls.map(([k, v]) => `${k}:${tidy(v)}${important ? ' !important' : ''}`).join(';');
}
const hasProp = (style, prop) => splitDecls(style || '').some(([k]) => k === prop);
const getProp = (style, prop) => { const d = splitDecls(style || '').find(([k]) => k === prop); return d ? d[1] : null; };

// 按压态：style-hover / style-active → hover-class
const hoverClasses = new Map();
function hoverClass(el) {
  const h = el.attribs['style-hover'], a = el.attribs['style-active'];
  if (!h && !a) return '';
  const css = [h, a].filter(Boolean).map(s => convStyle(s, { important: true })).join(';');
  if (!hoverClasses.has(css)) hoverClasses.set(css, 'hv' + hoverClasses.size);
  return hoverClasses.get(css);
}

// ───────────────────────── 3. SVG → WXS 函数 ─────────────────────────
const svgFns = [];
const SVG_TAGS = new Set(['svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'text', 'ellipse', 'defs', 'linearGradient', 'stop']);
const rootsOf = expr => { const m = /^([A-Za-z_$][\w$]*)/.exec(expr.trim()); return m ? m[1] : null; };
const jsStr = s => JSON.stringify(s);

// 把一个含 {{ }} 的属性值编译成 WXS 表达式（字符串拼接）
function interp(val, free, esc) {
  const parts = [];
  let last = 0, m;
  BIND_RE.lastIndex = 0;
  while ((m = BIND_RE.exec(val))) {
    if (m.index > last) parts.push(jsStr(resolveCss(val.slice(last, m.index), true)));
    const e = m[1].trim(), r = rootsOf(e);
    if (r && !['true', 'false', 'null'].includes(r)) free.add(r);
    parts.push(esc ? `x(${e})` : `(${e})`);
    last = m.index + m[0].length;
  }
  if (last < val.length) parts.push(jsStr(resolveCss(val.slice(last), true)));
  return parts.length ? parts.join('+') : '""';
}

function compileSvg(svg, colorExpr) {
  const free = new Set(), lines = [], loopVars = new Set();
  let n = 0;
  const emit = s => lines.push(s);
  const attrs = (el, isRoot) => {
    const out = [];
    for (const [k, v0] of Object.entries(el.attribs)) {
      if (k.startsWith('on') || k === 'pointer-events' || k.startsWith('hint-') || k === 'aria-label') continue;
      if (isRoot && ['style', 'width', 'height'].includes(k)) continue;
      let v = v0;
      if (k === 'style') v = convStyle(v);
      if (/currentColor/.test(v)) {
        if (colorExpr.dyn) { out.push(`" ${k}='"+(${colorExpr.expr})+"'"`); if (rootsOf(colorExpr.expr)) free.add(rootsOf(colorExpr.expr)); continue; }
        v = v.replace(/currentColor/g, colorExpr.value);
      }
      const ex = interp(v, free, false);
      out.push(`" ${k}='"+${ex}+"'"`);
    }
    return out.join('+');
  };
  const walk = el => {
    if (el.type === 'text') {
      const t = el.data.replace(/\s+/g, ' ').trim();
      if (t) emit(`o+=${interp(escText(t), free, true)};`);
      return;
    }
    if (el.type !== 'tag') return;
    if (el.attribs.onClick) return; // 可点区域另做透明覆盖层
    if (el.name === 'sc-for') {
      const list = onlyBinding(el.attribs.list), as = el.attribs.as, i = 'i' + n++;
      const r = rootsOf(list); if (r && !loopVars.has(r)) free.add(r);
      loopVars.add(as);
      emit(`for(var ${i}=0;${i}<(${list}).length;${i}++){var ${as}=(${list})[${i}];`);
      (el.children || []).forEach(walk);
      emit('}');
      return;
    }
    if (el.name === 'sc-if') {
      const v = onlyBinding(el.attribs.value), r = rootsOf(v); if (r && !loopVars.has(r)) free.add(r);
      emit(`if(${v}){`); (el.children || []).forEach(walk); emit('}');
      return;
    }
    if (!SVG_TAGS.has(el.name)) { warn('SVG 内未知元素 ' + el.name); return; }
    emit(`o+="<${el.name}"+${attrs(el, false) || '""'}+">";`);
    (el.children || []).forEach(walk);
    emit(`o+="</${el.name}>";`);
  };
  (svg.children || []).forEach(walk);
  loopVars.forEach(v => free.delete(v));
  return { lines, free: [...free] };
}

function svgRootAttrs(svg) {
  const a = svg.attribs, vb = (a.viewBox || '').split(/\s+/).map(Number);
  const pct = /%$/.test(a.width || '');
  const w = pct ? vb[2] : a.width, h = a.height || (pct ? vb[3] : null);
  let head = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${a.viewBox}'`;
  if (w) head += ` width='${w}'`;
  if (h) head += ` height='${h}'`;
  for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) if (a[k] && !/currentColor|\{\{/.test(a[k])) head += ` ${k}='${resolveCss(a[k], true)}'`;
  return { head, vb, pct, dynRootAttrs: Object.entries(a).filter(([k, v]) => ['fill', 'stroke'].includes(k) && /currentColor|\{\{/.test(v)) };
}

function svgToWxml(svg, colorExpr) {
  const ringLoop = find(svg, n => n.name === 'sc-for' && onlyBinding(n.attribs.list) === 'rings');
  if (ringLoop) return `<rings list="{{rings}}" size="${svg.attribs.width || 124}" style="flex:none"/>`;
  const a = svg.attribs, { head, vb, pct, dynRootAttrs } = svgRootAttrs(svg);
  const { lines, free } = compileSvg(svg, colorExpr);
  let headExpr = jsStr(head);
  for (const [k, v] of dynRootAttrs) {
    if (/currentColor/.test(v)) {
      if (colorExpr.dyn) { headExpr += `+" ${k}='"+(${colorExpr.expr})+"'"`; free.push(rootsOf(colorExpr.expr)); }
      else headExpr += `+" ${k}='${colorExpr.value}'"`;
    } else headExpr += `+" ${k}='"+${interp(v, new Set(free), false)}+"'"`;
  }
  const params = [...new Set(free.filter(Boolean))];
  let style = convStyle(a.style || '');
  style = style.split(';').filter(d => !/^overflow:/.test(d) && !/^color:/.test(d)).join(';');
  const sz = [];
  if (pct) sz.push(`width:${a.width}`);
  else { if (a.width) sz.push(`width:${a.width}px`); if (a.height) sz.push(`height:${a.height}px`); }
  const imgStyle = [...sz, 'display:block', style].filter(Boolean).join(';');
  const mode = pct ? 'widthFix' : 'scaleToFill';
  let src;
  if (!params.length && !lines.some(l => l.includes('x(') || l.includes('for('))) {
    // 纯静态：构建期直接算出 data URI
    let o = '';
    const ctx = { o: '' };
    // eslint-disable-next-line no-new-func
    new Function('ctx', 'x', `var o=${headExpr}+">";${lines.join('')}ctx.o=o+"</svg>";`)(ctx, v => v);
    o = ctx.o;
    src = 'data:image/svg+xml,' + encodeURIComponent(o).replace(/'/g, '%27');
  } else {
    const name = 's' + svgFns.length;
    svgFns.push(`function ${name}(${params.join(',')}){var o=${headExpr}+">";${lines.join('')}o+="</svg>";return u(o);}`);
    src = `{{svg.${name}(${params.join(',')})}}`;
  }
  // 可点区域（图表命中区）→ 透明覆盖层
  const overlay = svgOverlay(svg, vb);
  if (!overlay) return `<image class="svgi" src="${escAttr(src)}" mode="${mode}" style="${escAttr(imgStyle)}"/>`;
  const wrapStyle = [...sz, 'position:relative', style].filter(Boolean).join(';');
  return `<view style="${escAttr(wrapStyle)}"><image class="svgi" src="${escAttr(src)}" mode="${mode}" style="width:100%;display:block${pct ? '' : ';height:100%'}"/>${overlay}</view>`;
}

function svgOverlay(svg, vb) {
  const walk = el => {
    if (el.type !== 'tag') return '';
    if (el.name === 'sc-for') {
      const inner = (el.children || []).map(walk).join('');
      return inner ? `<block wx:for="{{${onlyBinding(el.attribs.list)}}}" wx:for-item="${el.attribs.as}" wx:for-index="${el.attribs.as}__i">${inner}</block>` : '';
    }
    if (el.name === 'sc-if') {
      const inner = (el.children || []).map(walk).join('');
      return inner ? `<block wx:if="{{${onlyBinding(el.attribs.value)}}}">${inner}</block>` : '';
    }
    if (el.attribs.onClick) {
      const num = (v, total) => { const b = onlyBinding(v); return b ? `{{(${b})/${total}*100}}` : (parseFloat(v) / total * 100).toFixed(4); };
      const a = el.attribs;
      const st = `position:absolute;left:${num(a.x || '0', vb[2])}%;top:${num(a.y || '0', vb[3])}%;width:${num(a.width, vb[2])}%;height:${num(a.height, vb[3])}%`;
      return `<view style="${st}" bindtap="evOn" data-p="{{${onlyBinding(a.onClick)}}}"/>`;
    }
    return (el.children || []).map(walk).join('');
  };
  return (svg.children || []).map(walk).join('');
}

// ───────────────────────── 4. 模板节点 → WXML ─────────────────────────
let slotN = 0, ptrN = 0;
function colorOf(el, inherited) {
  const c = getProp(el.attribs.style || '', 'color');
  if (!c) return inherited;
  const b = onlyBinding(c);
  if (b) return { dyn: true, expr: b };
  if (c === 'inherit') return inherited;
  return { dyn: false, value: resolveCss(c, true) };
}

function convAttrsCommon(el, { tag }) {
  const a = el.attribs, out = [];
  if (a.onClick) out.push(`bindtap="evOn" data-p="${tidy(a.onClick)}"`);
  if (a.onPointerDown) out.push(`bindtouchstart="evPd" data-pd="${tidy(a.onPointerDown)}"`);
  if (a.onPointerMove) out.push(`catchtouchmove="evPm" data-pm="${tidy(a.onPointerMove)}"`);
  if (a.onPointerUp) out.push(`bindtouchend="evPu" data-pu="${tidy(a.onPointerUp)}"`);
  if (a.onPointerCancel) out.push(`bindtouchcancel="evPu"`);
  if (a['aria-label']) out.push(`aria-label="${escAttr(a['aria-label'])}"`);
  const hv = hoverClass(el);
  if (hv && (tag === 'view' || tag === 'button')) out.push(`hover-class="${hv}" hover-stay-time="100" hover-stop-propagation`);
  return out;
}

function node(el, ctx) {
  if (el.type === 'text') {
    const raw = el.data.replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    // 只由「元素绑定」组成的文本（如 {{ toastEl }} {{ celebrateEl }}）→ 逐个渲染成 <vnode>
    const binds = [...raw.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map(m => m[1]);
    if (binds.length && raw.replace(/\{\{[^}]*\}\}/g, '').trim() === '' && binds.every(b => VNODE_KEYS.has(b))) {
      return binds.map(b => `<vnode wx:if="{{${b}}}" n="{{${b}}}" bind:act="evV"/>`).join('');
    }
    return escText(tidy(raw)).replace(/\{\{([^}]*)\}\}/g, (m, e) => `{{${e.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')}}}`);
  }
  if (el.type !== 'tag') return '';
  const a = el.attribs, color = colorOf(el, ctx.color), sub = { ...ctx, color };
  const children = () => (el.children || []).map(c => node(c, sub)).join('');

  switch (el.name) {
    case 'sc-if':
      return `<block wx:if="{{${onlyBinding(a.value)}}}">${children()}</block>`;
    case 'sc-for': {
      const list = onlyBinding(a.list);
      return `<block wx:for="{{${list}}}" wx:for-item="${a.as}" wx:for-index="${a.as}__i">${children()}</block>`;
    }
    case 'svg':
      return svgToWxml(el, color);
    case 'image-slot': {
      const id = tidy(a.id), ph = (a.placeholder || '').replace(/^拖入/, '点击添加').replace(/ · 拖入/, ' · 点击添加').trim();
      const key = id.replace(/^\{\{|\}\}$/g, '');
      slotN++;
      return `<view class="slot slot-${a.shape || 'rounded'}" bindtap="evSlot" data-id="${id}"><image wx:if="{{rtSlots[${key}]}}" class="slot-img" src="{{rtSlots[${key}]}}" mode="aspectFill"/><view wx:else class="slot-empty"><image class="slot-ic" src="/assets/slot.svg"/>${ph ? `<view class="slot-cap">${escText(ph)}</view>` : ''}</view></view>`;
    }
    case 'img':
      return `<image src="${tidy(a.src)}" mode="aspectFill" style="${escAttr(convStyle(a.style))}"/>`;
    case 'input':
      return inputNode(el);
    case 'label': {
      const file = (el.children || []).find(c => c.type === 'tag' && c.name === 'input' && c.attribs.type === 'file');
      if (file) {
        const fa = file.attribs, rest = (el.children || []).filter(c => c !== file).map(c => node(c, sub)).join('');
        if (a['aria-label'] === '选择头像') {
          // 微信规范：头像必须用 open-type="chooseAvatar"
          return `<button class="b rb" open-type="chooseAvatar" bindchooseavatar="evAvatar" data-p="${tidy(fa.onChange)}" style="${escAttr(convStyle(a.style))}" hover-class="none">${rest}</button>`;
        }
        const hv = hoverClass(el);
        return `<view class="s" bindtap="evFile" data-p="${tidy(fa.onChange)}" data-accept="${escAttr(fa.accept || '')}" data-capture="${fa.capture || ''}" style="${escAttr(convStyle(a.style))}"${hv ? ` hover-class="${hv}" hover-stay-time="100"` : ''}>${rest}</view>`;
      }
      break;
    }
    default:
  }

  // 普通元素：div/span/button/label/p → view
  let style = a.style || '';
  const cls = [];
  if (el.name === 'button') { cls.push('b'); if (!hasProp(style, 'display')) cls.push('bc'); }
  else if (el.name === 'span' || el.name === 'label') cls.push('s');
  else if (!['div', 'p'].includes(el.name)) warn('未知标签按 view 处理：' + el.name);

  // 手机画框 → 真机：状态栏高度、导航栏高度用实际值
  if (el === phone) {
    style = style.replace(/height:874px/, 'height:100vh').replace(/padding-top:58px/, 'padding-top:{{rtSb}}px');
  }
  if (ctx.parent === phone && /height:44px/.test(style) && /position:relative/.test(style)) {
    style = style.replace(/height:44px/, 'height:{{rtNavH}}px') + '; padding-right:{{rtCapW}}px';
  }
  // 设计稿画的胶囊按钮：真机由微信绘制，去掉
  if (/width:87px/.test(style) && /right:7px/.test(style)) return '';

  const attrs = convAttrsCommon(el, { tag: 'view' });
  if (a.onPointerDown) attrs.push(`id="ptr${ptrN++}"`);
  const inner = (el.children || []).map(c => node(c, { ...sub, parent: el })).join('');
  // 聊天消息区：需要滚到底，用 scroll-view
  if (a.ref) {
    return `<scroll-view scroll-y enhanced show-scrollbar="{{false}}" scroll-top="{{rtChatTop}}" scroll-with-animation class="${cls.join(' ')}" style="${escAttr(convStyle(style))}">${inner}</scroll-view>`;
  }
  const head = ['view', cls.length ? `class="${cls.join(' ')}"` : '', `style="${escAttr(convStyle(style))}"`, ...attrs].filter(Boolean).join(' ');
  return `<${head}>${inner}</view>`;
}

function inputNode(el) {
  const a = el.attribs, style = escAttr(convStyle(a.style)), on = tidy(a.onChange || '');
  if (a.type === 'range') {
    return `<slider class="rng" min="${a.min || 0}" max="${a.max || 100}" value="${tidy(a.value)}" activeColor="${TOKENS['--color-accent']}" backgroundColor="${TOKENS['--color-neutral-700']}" block-size="22" block-color="${TOKENS['--color-accent']}" bindchanging="evIn" bindchange="evIn" data-p="${on}" style="${style}"/>`;
  }
  if (a.type === 'date') {
    return `<picker mode="date" value="${tidy(a.value)}" start="${tidy(a.min || '')}" end="${tidy(a.max || '')}" bindchange="evIn" data-p="${on}"><view class="dt" style="${style}">{{u.d(${onlyBinding(a.value)})}}</view></picker>`;
  }
  if (a.type === 'file') { warn('游离的 file input'); return ''; }
  const extra = [];
  const tb = a.type && onlyBinding(a.type);
  if (tb) extra.push(`password="{{${tb}==='password'}}"`);
  else if (a.type === 'password') extra.push('password');
  if (/uOnNick/.test(on)) extra.push('type="nickname"');
  if (a.onKeyDown) extra.push(`bindconfirm="evKey" data-k="${tidy(a.onKeyDown)}" confirm-type="send"`);
  return `<input class="in" value="${tidy(a.value || '')}" bindinput="evIn" data-p="${on}" placeholder="${escAttr(a.placeholder || '')}" placeholder-class="ph" maxlength="${a.maxlength || -1}" ${extra.join(' ')} style="${style}"/>`;
}

const body = node(phone, { color: { dyn: false, value: TOKENS['--color-text'] }, parent: null });

// ───────────────────────── 5. 输出 WXML / WXS / WXSS ─────────────────────────
const out = p => path.join(MP, p);
fs.mkdirSync(out('pages/app'), { recursive: true });
fs.mkdirSync(out('styles'), { recursive: true });
fs.mkdirSync(out('proto'), { recursive: true });

const banner = `<!-- 由 tools/dc2wxml.mjs 从「${path.basename(SRC)}」生成，请勿手改；改设计稿后重新运行 npm run gen -->\n`;
// page-meta 必须是页面第一个节点
const wxml = `<page-meta page-style="background:${TOKENS['--color-bg']}"/>\n` + banner +
  '<wxs src="./svg.wxs" module="svg"/>\n<wxs src="./svg.wxs" module="u"/>\n' +
  body + '\n';
fs.writeFileSync(out('pages/app/app.wxml'), wxml);

const wxs = `// 由 tools/dc2wxml.mjs 生成：设计稿里随数据变化的 SVG，在视图层拼成 data URI
var HEX = '0123456789ABCDEF';
function h2(c) { return '%' + HEX.charAt((c >> 4) & 15) + HEX.charAt(c & 15); }
function u(s) {
  var o = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 46 || c == 45 || c == 95 || c == 44 || c == 61 || c == 47 || c == 58 || c == 40 || c == 41 || c == 59) o += s.charAt(i);
    else if (c < 128) o += h2(c);
    else if (c < 2048) o += h2(192 | (c >> 6)) + h2(128 | (c & 63));
    else o += h2(224 | (c >> 12)) + h2(128 | ((c >> 6) & 63)) + h2(128 | (c & 63));
  }
  return 'data:image/svg+xml,' + o;
}
function x(v) {
  if (v === undefined || v === null) return '';
  return ('' + v).replace(getRegExp('&', 'g'), '&amp;').replace(getRegExp('<', 'g'), '&lt;').replace(getRegExp('>', 'g'), '&gt;');
}
function d(v) { return v ? ('' + v).replace(getRegExp('-', 'g'), '/') : ''; }
${svgFns.join('\n')}
module.exports = { ${['d', ...svgFns.map((_, i) => 's' + i)].map(k => `${k}: ${k}`).join(', ')} };
`;
fs.writeFileSync(out('pages/app/svg.wxs'), wxs);

// 关键帧原样搬过来（从 helmet <style> 里取）
const styleTag = find(doc, n => n.name === 'style');
const css = (styleTag.children || []).map(c => c.data).join('');
const keyframes = (css.match(/@keyframes[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g) || []).join('\n');
const gen = `/* 由 tools/dc2wxml.mjs 生成 */\n${keyframes}\n${[...hoverClasses].map(([c, n]) => `.${n}{${c}}`).join('\n')}\n`;
fs.writeFileSync(out('pages/app/gen.wxss'), gen);

const tokens = `/* 由 tools/dc2wxml.mjs 生成：Nocturne 设计令牌 + 原型 v12 覆盖（oklch 已按 CSS Color 4 色域映射换算） */
page {
${Object.entries(TOKENS).map(([k, v]) => `  ${k}: ${v};`).join('\n')}
  --font-heading: "Inter", system-ui, -apple-system, "PingFang SC", "Helvetica Neue", sans-serif;
  --font-heading-weight: 500;
  --font-body: "Inter", system-ui, -apple-system, "PingFang SC", "Helvetica Neue", sans-serif;
  --space-1: 2.8px;
  --space-2: 5.6px;
  --space-3: 8.4px;
  --space-4: 11.2px;
  --space-6: 16.8px;
  --space-8: 22.4px;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 14px;
  --shadow-sm: 0 0 0 1px #3f424d;
  --shadow-md: 0 0 0 1px #595d6c, 0 6px 18px rgba(0,0,0,0.55);
  --shadow-lg: 0 0 0 1px #9397ab, 0 16px 40px rgba(0,0,0,0.65);
}
`;
fs.writeFileSync(out('styles/tokens.wxss'), tokens);

// ───────────────────────── 6. 抽取逻辑脚本 ─────────────────────────
const scriptTag = find(doc, n => n.name === 'script' && n.attribs && 'data-dc-script' in n.attribs);
let logic = (scriptTag.children || []).map(c => c.data).join('');
const props = JSON.parse(scriptTag.attribs['data-props'] || '{}');
const defProps = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v.default]));

// 补丁：浏览器专有实现换成小程序实现（目标代码找不到时报错，避免设计稿更新后悄悄失效）
const PATCHES = [
  ['cheer', /const cheer = \(\) => \{[\s\S]*?\n\};\n/, 'const cheer = () => Shim.cheer();\n'],
  ['dl', /const dl = \(name, text, type\) => \{[^\n]*\n/, 'const dl = (name, text, type) => Shim.download(name, text, type);\n'],
  ['CamView', /class CamView extends React\.Component \{[\s\S]*?\n\}\n(?=class Wave)/, 'const CamView = Shim.CamView;\n'],
  ['Wave', /class Wave extends React\.Component \{[\s\S]*?\n\}\n(?=\nclass Component)/, 'const Wave = Shim.Wave;\n'],
  // 免费额度以后台配置为准（启动时从 /api/config/bootstrap 取到）
  ['AI_FREE', /const AI_FREE = 20;/, 'const AI_FREE = Shim.aiFree();'],
  // 只用 DeepSeek：默认模型 deepseek-flash（文字和图片都支持），可选 deepseek-v4-pro
  ['默认模型', /model: 'deepseek-chat' \}/, "model: 'deepseek-flash' }"],
  ['模型列表', /\['deepseek-chat', 'deepseek-reasoner'\]/, "['deepseek-flash', 'deepseek-v4-pro']"],
  // 点底部导航不振动（产品要求）
  ['导航振动', / try \{ navigator\.vibrate && navigator\.vibrate\(8\); \} catch \(e2\) \{\}/, '']
];
for (const [name, re, rep] of PATCHES) {
  if (!re.test(logic)) throw new Error(`补丁 ${name} 没匹配到设计稿脚本，需要更新 tools/dc2wxml.mjs`);
  logic = logic.replace(re, rep);
}

const logicOut = `// 由 tools/dc2wxml.mjs 从「${path.basename(SRC)}」抽取，请勿手改。
// 设计稿里的交互逻辑原样保留；浏览器专有 API 由 ../runtime/shims.js 提供小程序实现。
/* eslint-disable */
const Shim = require('../runtime/shims.js');
const { React, DCLogic, localStorage, navigator, window, document, FileReader, requestAnimationFrame, cancelAnimationFrame } = Shim;
${logic}
module.exports = { Component, DEF_PROPS: ${JSON.stringify(defProps)}, AI_FREE, KEY, PERSIST, FEATS, SYS, PROG_SYS, CHAT_SYS };
`;
fs.writeFileSync(out('proto/logic.js'), logicOut);

console.log(`✓ 生成完成：${hoverClasses.size} 个按压态，${svgFns.length} 个动态 SVG，${slotN} 个图片位`);
if (warnings.length) { console.log('⚠ 需要关注：'); [...new Set(warnings)].forEach(w => console.log('  - ' + w)); }
