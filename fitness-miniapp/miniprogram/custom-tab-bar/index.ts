// 自定义底部导航（微信 tabBar.custom）：悬浮胶囊 + 毛玻璃，选中项有高亮块；可以按住左右拖动切换。
// 关掉「饮食记录」功能时隐藏饮食标签。各标签页在 onShow 里调用 getTabBar().select(路径)。
import { getState, subscribe } from '../store/index';
import { ICONS, iconUri } from '../utils/icons';
import { C } from '../utils/colors';

const TABS: [string, string, string][] = [
  ['home', '今天', '/pages/home/index'],
  ['train', '训练', '/pages/train/index'],
  ['diet', '饮食', '/pages/diet/index'],
  ['history', '进步', '/pages/progress/index'],
  ['me', '我的', '/pages/me/index']
];

interface Tab { key: string; label: string; url: string; icon: string; iconOn: string }

Component({
  data: {
    tabs: [] as Tab[],
    current: 0,
    /** 高亮块位置（0–1）和过渡 */
    pos: 0,
    dragging: false,
    hot: 0,
    /** 页面打开弹层时隐藏 */
    hidden: false
  },
  lifetimes: {
    attached() {
      this.build();
      (this as any).unsub = subscribe(() => this.build());
    },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  methods: {
    build() {
      const f = getState().feat || {};
      const list = TABS.filter(([k]) => k !== 'diet' || f.diet !== false);
      if (list.length === this.data.tabs.length) return;
      this.setData({
        tabs: list.map(([key, label, url]) => ({ key, label, url, icon: iconUri(ICONS[key], C.n400, 22), iconOn: iconUri(ICONS[key], C.accent100, 22) }))
      });
      if (this.data.current >= list.length) this.setData({ current: list.length - 1 });
    },
    /** 标签页 onShow 时调用：标出当前页 */
    select(url: string) {
      const i = Math.max(0, this.data.tabs.findIndex(t => t.url === url));
      this.setData({ current: i, hot: i, pos: i / this.data.tabs.length, dragging: false });
    },
    go(i: number) {
      const t = this.data.tabs[i];
      if (!t || i === this.data.current) { this.setData({ pos: this.data.current / this.data.tabs.length, hot: this.data.current, dragging: false }); return; }
      wx.switchTab({ url: t.url });
    },
    onTap(e: WechatMiniprogram.TouchEvent) {
      if (Date.now() - ((this as any).dragEnd || 0) < 400) return;
      this.go(Number(e.currentTarget.dataset.i));
    },
    // ── 拖动：手指位置换算成高亮块位置，松手时切到最近的标签
    onTouchStart(e: WechatMiniprogram.TouchEvent) {
      this.createSelectorQuery().select('.bar').boundingClientRect(r => {
        if (!r) return;
        (this as any).rect = r;
        (this as any).x0 = e.touches[0].clientX;
        (this as any).moved = false;
      }).exec();
    },
    onTouchMove(e: WechatMiniprogram.TouchEvent) {
      const r = (this as any).rect;
      if (!r) return;
      const x = e.touches[0].clientX, n = this.data.tabs.length;
      if (!(this as any).moved && Math.abs(x - (this as any).x0) <= 6) return;
      (this as any).moved = true;
      const inner = r.width - 10, pos = Math.min((n - 1) / n, Math.max(0, (x - r.left - 5) / inner - 0.5 / n));
      this.setData({ pos, dragging: true, hot: Math.min(n - 1, Math.max(0, Math.round(pos * n))) });
    },
    onTouchEnd() {
      if (!(this as any).moved) { (this as any).rect = null; return; }
      (this as any).rect = null;
      (this as any).dragEnd = Date.now();
      this.go(this.data.hot);
    }
  }
});
