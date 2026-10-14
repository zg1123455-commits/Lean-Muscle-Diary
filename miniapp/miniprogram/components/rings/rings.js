// 首页三个进度圆环（训练 / 蛋白质 / 步数）。设计稿用 SVG 的 stroke-dashoffset 过渡做「涨上去」的动画，
// 小程序里 SVG 只能当图片显示、过渡不会播放，这里用 canvas 逐帧画出同样的效果：
// 进入首页时从 0 涨到当前值，数值变化时从旧值平滑过渡（1.3 秒，缓动与设计稿 cubic-bezier(.3,.8,.3,1) 接近）。
const DUR = 1300;
const ease = t => 1 - Math.pow(1 - t, 3.2);

Component({
  properties: {
    list: { type: Array, value: [] },
    size: { type: Number, value: 124 }
  },
  lifetimes: {
    attached() { this.cur = []; },
    ready() { this.init(); },
    detached() { this.dead = true; if (this.canvas && this.raf) this.canvas.cancelAnimationFrame(this.raf); }
  },
  observers: {
    list(l) { if (this.ctx) this.animate(l); }
  },
  methods: {
    init() {
      this.createSelectorQuery().select('#c').fields({ node: true, size: true }).exec(res => {
        const r = res && res[0];
        if (!r || !r.node || this.dead) return;
        const dpr = wx.getWindowInfo().pixelRatio || 2;
        this.canvas = r.node;
        this.canvas.width = r.width * dpr;
        this.canvas.height = r.height * dpr;
        this.ctx = this.canvas.getContext('2d');
        this.ctx.scale(dpr, dpr);
        this.animate(this.data.list);
      });
    },
    // 设计稿每个环的 off = 周长 × (1 − 完成度)，这里换算回 0–1 的完成度
    targets(l) { return (l || []).map(x => { const c = parseFloat(x.c) || 1; return Math.max(0, Math.min(1, 1 - (parseFloat(x.off) || 0) / c)); }); },
    animate(l) {
      const to = this.targets(l), from = to.map((_, i) => this.cur[i] || 0), t0 = Date.now();
      if (this.raf) this.canvas.cancelAnimationFrame(this.raf);
      const step = () => {
        if (this.dead) return;
        const k = Math.min(1, (Date.now() - t0) / DUR), e = ease(k);
        this.cur = to.map((v, i) => from[i] + (v - from[i]) * e);
        this.draw(l);
        if (k < 1) this.raf = this.canvas.requestAnimationFrame(step);
      };
      step();
    },
    draw(l) {
      const g = this.ctx, s = this.data.size, k = s / 132;
      g.clearRect(0, 0, s, s);
      g.lineWidth = 11 * k;
      g.lineCap = 'round';
      (l || []).forEach((x, i) => {
        const r = (parseFloat(x.r) || 0) * k, cx = s / 2, top = -Math.PI / 2;
        g.beginPath(); g.strokeStyle = x.track; g.arc(cx, cx, r, 0, Math.PI * 2); g.stroke();
        const p = this.cur[i] || 0;
        if (p > 0.001) { g.beginPath(); g.strokeStyle = x.col; g.arc(cx, cx, r, top, top + Math.PI * 2 * p); g.stroke(); }
      });
    }
  }
});
