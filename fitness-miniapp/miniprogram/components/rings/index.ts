// 首页三个进度圆环（训练 / 蛋白质 / 步数）。用 <image> 显示 SVG，动画写成 SVG 自带的 <animate>：
// 进入首页从 0 涨到当前值，数值变化时从旧值过渡，1.3 秒（缓动同设计稿 cubic-bezier(.3,.8,.3,1)）。
// 不用 canvas：canvas 在部分环境是原生层，会盖住弹层、不受遮罩变暗影响。

/** 一个圆环：半径、周长、目标偏移（越小越满）、颜色、底色 */
export interface Ring { r: number; c: string; off: string; col: string; track: string }

Component({
  options: { virtualHost: true },
  properties: {
    list: { type: Array, value: [] },
    size: { type: Number, value: 124 }
  },
  data: { src: '' },
  lifetimes: { attached() { this.render(this.data.list as Ring[]); } },
  observers: { list(l: Ring[]) { this.render(l); } },
  methods: {
    render(list: Ring[]) {
      const self = this as any;
      if (!self.prev) self.prev = [];
      const key = (list || []).map(x => x.off + '|' + x.col).join(',');
      if (key === self.key) return;
      self.key = key;
      const body = (list || []).map((x, i) => {
        const r = Number(x.r) || 0, c = parseFloat(x.c) || 2 * Math.PI * r, off = parseFloat(x.off);
        const to = isNaN(off) ? c : off, from = self.prev[i] == null ? c : self.prev[i];
        const anim = from === to ? '' : `<animate attributeName="stroke-dashoffset" from="${from}" to="${to}" dur="1.3s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".3 .8 .3 1"/>`;
        return `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${x.track}" stroke-width="11"/>` +
          `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${x.col}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${to}" transform="rotate(-90 66 66)">${anim}</circle>`;
      }).join('');
      self.prev = (list || []).map(x => { const o = parseFloat(x.off); return isNaN(o) ? parseFloat(x.c) : o; });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132">${body}</svg>`;
      this.setData({ src: 'data:image/svg+xml,' + encodeURIComponent(svg) });
    }
  }
});
