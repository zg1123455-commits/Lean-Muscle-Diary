// AI 服务：内置 AI（走我们的后端，每天有免费次数）或自带 DeepSeek Key（手机直接请求 DeepSeek，Key 只存在手机里）
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { DEEPSEEK_MODELS, askAiRaw, getDailyFree, isBuiltin, modelName, quotaUsed } from '../../services/ai';
import { C } from '../../utils/colors';

interface ApiUi { busy: boolean; msg: string; showKey: boolean }

Page({
  data: { modes: [], models: [] } as Record<string, any>,
  ui: null as unknown as ApiUi,

  onLoad() { this.ui = { busy: false, msg: '', showKey: false }; connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const s = getState(), a = s.api, built = isBuiltin(s), free = getDailyFree(), used = quotaUsed(s), ok = this.ui.msg === 'ok';
    update(this as any, {
      modes: ([['builtin', '内置 AI', '推荐 · 不用设置'], ['own', '自带 API Key', '用自己的 DeepSeek 账号']] as [string, string, string][]).map(([k, l, d]) => {
        const on = (a.mode || 'builtin') === k;
        return { k, l, d, bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.text };
      }),
      built, own: !built,
      quota: `${used} / ${free} 次`, quotaPct: Math.min(100, Math.round(used / free * 100)),
      url: a.url, key: a.key, model: a.model, password: !this.ui.showKey, eye: this.ui.showKey ? '隐藏' : '显示',
      models: DEEPSEEK_MODELS.map(m => ({ m, n: modelName(m), bd: a.model === m ? C.accent : C.divider, fg: a.model === m ? C.accent200 : C.n400 })),
      thinkTxt: a.thinking ? '开' : '关', thinkFg: a.thinking ? C.accent300 : C.n500,
      msgOn: !!this.ui.msg, msg: ok ? '连接成功，可以用了。' : `连接失败：${this.ui.msg}`, msgFg: ok ? C.accent300 : C.n300,
      testTxt: this.ui.busy ? '测试中…' : '测试连接',
      priv: built ? '只把你的训练、饮食和身体记录发到我们的服务器生成建议，不发头像和照片，不用于其他用途。' : '数据从你的手机直接发给 DeepSeek，不经过我们的服务器。不发头像和照片。'
    });
  },

  setApi(patch: Partial<ReturnType<typeof getState>['api']>) { this.ui.msg = ''; setState(s => ({ api: { ...s.api, ...patch } })); },
  onMode(e: WechatMiniprogram.TouchEvent) { this.setApi({ mode: e.currentTarget.dataset.k }); },
  onUrl(e: WechatMiniprogram.Input) { this.setApi({ url: e.detail.value.trim() }); },
  onKey(e: WechatMiniprogram.Input) { this.setApi({ key: e.detail.value.trim() }); },
  onModelInput(e: WechatMiniprogram.Input) { this.setApi({ model: e.detail.value.trim() }); },
  onModel(e: WechatMiniprogram.TouchEvent) { this.setApi({ model: e.currentTarget.dataset.m }); },
  onThinking() { this.setApi({ thinking: !getState().api.thinking }); },
  onEye() { this.ui.showKey = !this.ui.showKey; this.render(); },
  onClear() { this.setApi({ key: '' }); },
  async onTest() {
    if (this.ui.busy) return;
    this.ui.busy = true;
    this.ui.msg = '';
    this.render();
    try {
      await askAiRaw({ scene: 'ping', messages: [{ role: 'user', content: '回复：连接成功' }] });
      this.ui.msg = 'ok';
    } catch (e) {
      this.ui.msg = (e as Error).message || '网络错误';
    }
    this.ui.busy = false;
    this.render();
  }
});
