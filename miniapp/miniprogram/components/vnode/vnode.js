// 声波：原型用 31 根竖条，中间高两边低；没有实时音量时按说话/安静两种节奏动画
const N = 31;
const BARS = Array.from({ length: N }, (_, i) => {
  const c = 1 - Math.abs(i - (N - 1) / 2) / (N / 2);
  return { i, op: (0.3 + 0.7 * c).toFixed(2), d: ((i * 0.9) % 1.4).toFixed(2), h: Math.round(6 + 46 * c) };
});

Component({
  // 不生成 <vnode> 外壳节点：设计稿里 width:100% 等布局是相对真实父元素的，多一层外壳会把按钮挤成窄条
  options: { virtualHost: true },
  properties: { n: { type: Object, value: null } },
  data: { bars: BARS },
  methods: {
    tap(e) {
      const p = e.currentTarget.dataset.p;
      if (p) this.triggerEvent('act', { p }, { bubbles: true, composed: true });
    },
    camErr() {
      wx.showToast({ title: '没有相机权限，可以从相册选', icon: 'none' });
    }
  }
});
