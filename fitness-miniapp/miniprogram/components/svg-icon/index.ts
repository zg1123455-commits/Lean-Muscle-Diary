// 图标（svg-icon，避开微信内置的 <icon>）：按名称取路径，拼成 SVG 图片显示（小程序不能直接写 <svg>）
import { ICONS, iconUri } from '../../utils/icons';

Component({
  options: { virtualHost: true },
  properties: {
    /** 图标名称，见 utils/icons.ts */
    name: { type: String, value: '' },
    color: { type: String, value: '#e9e9ed' },
    size: { type: Number, value: 20 }
  },
  data: { src: '' },
  lifetimes: {
    attached() { this.update(); }
  },
  observers: {
    'name, color, size'() { this.update(); }
  },
  methods: {
    update() {
      const p = ICONS[this.data.name];
      const src = p ? iconUri(p, this.data.color, this.data.size) : '';
      if (src !== this.data.src) this.setData({ src });
    }
  }
});
