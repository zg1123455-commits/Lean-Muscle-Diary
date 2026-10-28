// 功能开关：可选功能逐项开关、一键精简 / 全部打开。后台远程关闭的功能显示「已停用」，不能打开
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { note } from '../../store/actions';
import { C } from '../../utils/colors';
import { DEFAULT_FEATURES, FEATS } from '../../utils/constants';

Page({
  data: { presets: [], list: [] } as Record<string, any>,

  onLoad() { connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), F = { ...DEFAULT_FEATURES, ...s.feat }, off = s.remoteFeat || {};
    update(this as any, {
      simpleNote: '精简：只留训练记录、一键打卡和进步曲线。不用记饮食、睡眠和状态，也不出现 AI 建议。',
      presets: ([['精简：只留训练和打卡', false], ['全部打开', true]] as [string, boolean][]).map(([l, on]) => {
        const cur = FEATS.every(([k]) => !!F[k] === on);
        return { l, on, bd: cur ? C.accent : C.divider, fg: cur ? C.accent200 : C.n300 };
      }),
      list: FEATS.map(([k, l, d]) => {
        const locked = off[k] === false, on = !locked && !!F[k];
        return { k, l, d: locked ? '后台已停用这项功能' : d, t: locked ? '已停用' : on ? '开' : '关', fg: on ? C.accent300 : C.n500 };
      })
    });
  },

  onPreset(e: WechatMiniprogram.TouchEvent) {
    const on = !!e.currentTarget.dataset.on;
    setState({ feat: Object.fromEntries(FEATS.map(([k]) => [k, on])) });
  },
  onToggle(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as string, s = getState();
    if ((s.remoteFeat || {})[k] === false) { note('暂时不能打开', '这项功能在后台停用了'); return; }
    const F = { ...DEFAULT_FEATURES, ...s.feat };
    setState({ feat: { ...F, [k]: !F[k] } });
  }
});
