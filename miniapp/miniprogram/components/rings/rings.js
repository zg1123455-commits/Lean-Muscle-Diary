// 首页三个进度圆环（训练 / 蛋白质 / 步数）。设计稿用 SVG 的 stroke-dashoffset 过渡做「涨上去」的动画。
// 用普通 <image> 显示 SVG，动画写成 SVG 自带的 <animate>（图片里也会播放）：进入首页从 0 涨到当前值，
// 数值变化时从旧值过渡，1.3 秒，缓动同设计稿 cubic-bezier(.3,.8,.3,1)。
// 不用 canvas：canvas 在部分环境是原生层，会盖住弹层、不受遮罩变暗/模糊影响。
const { resolveCss } = require('../../runtime/color');

Component({
  properties: {
    list: { type: Array, value: [] },
    size: { type: Number, value: 124 }
  },
  data: { src: '' },
  lifetimes: { attached() { this.render(this.data.list); } },
  observers: { list(l) { this.render(l); } },
  methods: {
    render(l) {
      // observers 可能早于 attached 触发，这里自己初始化
      if (!this.prev) this.prev = [];
      const list = l || [], key = list.map(x => x.off + '|' + x.col).join(',');
      if (key === this.key) return;
      this.key = key;
      const body = list.map((x, i) => {
        const r = parseFloat(x.r) || 0, c = parseFloat(x.c) || 2 * Math.PI * r, off = parseFloat(x.off);
        const to = isNaN(off) ? c : off, from = this.prev[i] == null ? c : this.prev[i];
        const col = resolveCss(String(x.col || ''), true), track = resolveCss(String(x.track || ''), true);
        const anim = from === to ? '' : `<animate attributeName="stroke-dashoffset" from="${from}" to="${to}" dur="1.3s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".3 .8 .3 1"/>`;
        return `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${track}" stroke-width="11"/>` +
          `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${col}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${to}" transform="rotate(-90 66 66)">${anim}</circle>`;
      }).join('');
      this.prev = list.map(x => { const o = parseFloat(x.off); return isNaN(o) ? parseFloat(x.c) : o; });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132">${body}</svg>`;
      this.setData({ src: 'data:image/svg+xml,' + encodeURIComponent(svg) });
    }
  }
});
