// 体检报告（选填）：拍照上传 → AI 读出和训练有关的指标 → 给出计划调整建议（逐条采纳 / 不采纳）。
// 健康信息单独征得同意；照片读完服务端立即删除，读到的指标只存在手机里。
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { note } from '../../store/actions';
import type { AppState } from '../../store/state';
import { aiReady, askAi, isBuiltin, parseJson } from '../../services/ai';
import { agreePrivacy } from '../../services/auth';
import { C } from '../../utils/colors';
import { HEALTH_ADJ, HEALTH_ITEMS } from '../../utils/constants';
import { monthDay, today } from '../../utils/date';

const CONSENT_KEY = 'fit-health-consent';
type Health = NonNullable<AppState['health']>;

function buildView(s: AppState, busy: boolean) {
  const h = s.health;
  return {
    none: !h && !busy, busy, has: !!h && !busy,
    name: h ? h.name : '', at: h ? `上传于 ${h.at} · AI 已读取` : '',
    items: h ? h.items.map(([n, v, f], i) => ({ i, n, v, f, fg: f && f !== '正常' ? C.accent300 : C.n500 })) : [],
    tips: h ? h.tips.map(([t, why], i) => {
      const st = h.adj[i];
      return { i, t, why, open: !st, done: !!st, st: st === 'ok' ? '已采纳 · AI 给建议时会按这条来' : '没采纳 · 计划保持不变' };
    }) : [],
    iconColor: C.accent
  };
}

/** 健康信息单独同意（只问一次，同意记录同时写到服务端） */
function askConsent(): Promise<boolean> {
  if (wx.getStorageSync(CONSENT_KEY)) return Promise.resolve(true);
  return new Promise(resolve => wx.showModal({
    title: '健康信息授权',
    content: '体检报告属于敏感个人信息。照片只用于读出和训练、饮食有关的指标，读完立即从服务器删除；读到的指标只保存在你的手机里，可随时删除。同意后继续上传。',
    confirmText: '同意', cancelText: '不同意',
    success: async r => {
      if (!r.confirm) { resolve(false); return; }
      try {
        if (isBuiltin()) await agreePrivacy('health');
        wx.setStorageSync(CONSENT_KEY, 1);
        resolve(true);
      } catch (e) {
        note('授权没提交成功', '联网后再试');
        resolve(false);
      }
    },
    fail: () => resolve(false)
  }));
}

Page({
  data: { items: [], tips: [], iconColor: C.accent } as Record<string, any>,
  ui: null as unknown as { busy: boolean },

  onLoad() { this.ui = { busy: false }; connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() { update(this as any, buildView(getState(), this.ui.busy)); },

  async onUpload() {
    if (!aiReady()) { note('AI 暂时不能用', isBuiltin() ? '今天的免费次数用完了' : '先在「AI 服务」里配置'); return; }
    if (!(await askConsent())) return;
    wx.chooseMedia({
      count: 3, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'],
      success: res => this.read(res.tempFiles.map(f => f.tempFilePath))
    });
  },
  async read(paths: string[]) {
    this.ui.busy = true;
    this.render();
    try {
      const t = await askAi({
        scene: 'health_read',
        system: '你帮健身用户读体检报告。只提取和训练、饮食有关的指标，不做诊断，不推荐药物。再按指标给 2–4 条训练和饮食计划的调整建议，每条说明依据。只输出 JSON：{"items":[{"name":"指标","value":"数值和单位","flag":"偏高 / 偏低 / 正常"}],"adj":[{"t":"怎么调整","why":"依据"}]}',
        messages: [{ role: 'user', content: [...paths.map(path => ({ type: 'image' as const, path, purpose: 'health' as const })), { type: 'text' as const, text: '读这份体检报告。' }] }]
      });
      const j = parseJson<{ items: { name: string; value: string; flag: string }[]; adj: { t: string; why: string }[] }>(t);
      const items = (j.items || []).slice(0, 20).map(x => [String(x.name), String(x.value), String(x.flag || '')] as [string, string, string]);
      if (!items.length) throw new Error('没读到指标');
      const tips = (j.adj || []).slice(0, 4).map(x => [String(x.t), String(x.why)] as [string, string]);
      this.save({ name: `体检报告（${paths.length} 张照片）`, at: monthDay(today()), adj: {}, items, tips });
    } catch (e) {
      note('没读出来', (e as Error).message === '没读到指标' ? '换一张更清楚的照片再试' : (e as Error).message || '稍后再试');
    }
    this.ui.busy = false;
    this.render();
  },
  onSample() {
    this.save({ name: '示例体检报告', at: monthDay(today()), adj: {}, items: HEALTH_ITEMS.map(x => [...x] as [string, string, string]), tips: HEALTH_ADJ.map(x => [...x] as [string, string]) });
  },
  save(h: Health) { setState({ health: h }); },
  onDelete() { setState({ health: null }); note('已删除', '读到的指标已从手机里删除'); },
  setAdj(i: number, v: 'ok' | 'no' | null) {
    const h = getState().health;
    if (!h) return;
    const adj = { ...h.adj };
    if (v) adj[i] = v; else delete adj[i];
    setState({ health: { ...h, adj } });
  },
  onOk(e: WechatMiniprogram.TouchEvent) { this.setAdj(Number(e.currentTarget.dataset.i), 'ok'); note('✓', '已采纳，之后的建议会按这条来'); },
  onNo(e: WechatMiniprogram.TouchEvent) { this.setAdj(Number(e.currentTarget.dataset.i), 'no'); },
  onUndo(e: WechatMiniprogram.TouchEvent) { this.setAdj(Number(e.currentTarget.dataset.i), null); }
});
