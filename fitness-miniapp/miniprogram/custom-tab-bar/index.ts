// 自定义底部导航（微信 tabBar.custom）：悬浮胶囊 + 毛玻璃，选中项有高亮块；可以按住左右拖动切换。
// 关掉「饮食记录」功能时隐藏饮食标签。标签页显示时由 store/connect.ts 的 storePage 调用 select(路径)。
// 每个标签页有自己的一份导航实例：创建时直接停在当前页（不从第一个滑过来）；点击时先在当前实例里把高亮块滑到目标，
// 滑到位再 switchTab，新页面的实例已经停在同一位置，看起来是一次连续的过渡。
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
      this.buildTabs();
      // 当前页对应的标签：直接定位，不要过渡动画
      const pages = getCurrentPages(), route = pages.length ? '/' + pages[pages.length - 1].route : '';
      const i = this.data.tabs.findIndex(t => t.url === route);
      if (i >= 0) this.setData({ current: i, hot: i, pos: i / this.data.tabs.length, dragging: true });
      (this as any).unsub = subscribe(() => this.buildTabs());
    },
    detached() { (this as any).unsub && (this as any).unsub(); }
  },
  methods: {
    buildTabs() {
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
      (this as any).switching = false;
      // 已经在这个位置（创建时定好、或切走前滑过来的）就不再动，避免高亮块闪一下
      if (i === this.data.current && i === this.data.hot && Math.abs(this.data.pos - i / this.data.tabs.length) < 1e-6) {
        if (this.data.dragging) setTimeout(() => this.setData({ dragging: false }), 50);
        return;
      }
      // 回到之前打开过的标签页：它的高亮块还停在离开时滑去的位置，直接归位（不播动画）
      this.setData({ current: i, hot: i, pos: i / this.data.tabs.length, dragging: true });
      setTimeout(() => this.setData({ dragging: false }), 50);
    },
    goTab(i: number) {
      const t = this.data.tabs[i], n = this.data.tabs.length;
      if (!t || i === this.data.current) { this.setData({ pos: this.data.current / n, hot: this.data.current, dragging: false }); return; }
      if ((this as any).switching) return;
      (this as any).switching = true;
      // 先把高亮块滑到目标，再切页；目标页的导航实例创建时已经停在这里
      this.setData({ pos: i / n, hot: i, dragging: false });
      setTimeout(() => wx.switchTab({ url: t.url, complete: () => { (this as any).switching = false; } }), 170);
    },
    onTap(e: WechatMiniprogram.TouchEvent) {
      if (Date.now() - ((this as any).dragEnd || 0) < 400) return;
      this.goTab(Number(e.currentTarget.dataset.i));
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
      this.goTab(this.data.hot);
    }
  }
});
