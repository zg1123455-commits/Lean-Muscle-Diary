// 不同机型的 JS 引擎（iOS JavaScriptCore / 安卓 V8）对部分 API 支持不一，这里补齐设计稿逻辑用到的。

// 安卓部分机型 V8 不带完整 ICU，toLocaleString 不会加千分位；设计稿里大量用它格式化数字
(function () {
  const ok = (() => { try { return (12345).toLocaleString() === '12,345'; } catch (e) { return false; } })();
  if (ok) return;
  Number.prototype.toLocaleString = function () {
    const n = Number(this);
    if (!isFinite(n)) return String(n);
    const neg = n < 0, s = String(Math.abs(n)), [i, f] = s.split('.');
    const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + g + (f ? '.' + f : '');
  };
})();

if (!Object.fromEntries) {
  Object.fromEntries = it => { const o = {}; for (const [k, v] of it) o[k] = v; return o; };
}
if (!Array.prototype.flatMap) {
  // eslint-disable-next-line no-extend-native
  Array.prototype.flatMap = function (fn, self) { return [].concat(...this.map(fn, self)); };
}
if (!Array.prototype.flat) {
  // eslint-disable-next-line no-extend-native
  Array.prototype.flat = function (d = 1) { return d > 0 ? this.reduce((a, x) => a.concat(Array.isArray(x) ? x.flat(d - 1) : x), []) : this.slice(); };
}
