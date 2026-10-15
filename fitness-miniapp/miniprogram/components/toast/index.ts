// 顶部提示（「新纪录」「已保存」…）：读全局状态里的 toast，每个页面放一个
import { getState, subscribe } from '../../store/index';
import { C } from '../../utils/colors';

Component({
  options: { styleIsolation: 'apply-shared', virtualHost: true },
  data: { toast: null as { id: number; t: string; l: string } | null, fireColor: C.accent },
  lifetimes: {
    attached() {
      this.setData({ toast: getState().toast });
      (this as any).unsub = subscribe(s => { if (s.toast !== this.data.toast) this.setData({ toast: s.toast }); });
    },
    detached() { (this as any).unsub && (this as any).unsub(); }
  }
});
