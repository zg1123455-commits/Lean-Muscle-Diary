// 数字键盘（底部弹层）：记体重、睡眠、重量、次数等。确认时触发 confirm 事件，detail.value 为数字或 null（清空）
import { PAD_KEYS } from '../../utils/constants';
import { C } from '../../utils/colors';
import { oneDecimal } from '../../utils/format';
import { haptic } from '../../utils/device';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    show: { type: Boolean, value: false },
    label: { type: String, value: '' },
    unit: { type: String, value: '' },
    /** 初始值 */
    value: { type: null as any, value: null as any },
    /** 是否允许小数 */
    decimal: { type: Boolean, value: true },
    /** 确认时稍重的振动（只在训练页打开），其他地方按键和确认都是轻点 */
    buzz: { type: Boolean, value: false }
  },
  data: { buf: '', fresh: true, keys: [] as { k: string; fg: string }[] },
  observers: {
    'show, value, decimal'(show: boolean, value: number | null, decimal: boolean) {
      if (!show) return;
      this.setData({
        buf: value == null ? '' : oneDecimal(value), fresh: true,
        keys: PAD_KEYS.map(k => ({ k, fg: k === '.' && !decimal ? C.n700 : C.text }))
      });
    }
  },
  methods: {
    onKey(e: WechatMiniprogram.TouchEvent) {
      const k = e.currentTarget.dataset.k as string, { buf, fresh } = this.data;
      haptic('faint');
      // 第一次按键替换原值；小数点只能有一个
      if (k === '.' && (!this.data.decimal || (!fresh && buf.includes('.')))) return;
      let b = fresh ? '' : buf;
      if (k === '⌫') b = b.slice(0, -1);
      else if (k === '.') b = (b || '0') + '.';
      else if (b.length < 6) b = b === '0' ? k : b + k;
      this.setData({ buf: b, fresh: false });
    },
    onOk() {
      haptic(this.data.buzz ? 'soft' : 'faint');
      const v = this.data.buf === '' ? null : parseFloat(this.data.buf);
      this.triggerEvent('confirm', { value: v });
    },
    onClose() { this.triggerEvent('close'); }
  }
});
