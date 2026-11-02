// 意见反馈：文字 + 选填联系方式；勾选后附带本机最近的操作日志（services/oplog.ts），提交到后台「意见反馈」
import { submitFeedback } from '../../services/auth';
import { goLogin } from '../../services/boot';
import { getState } from '../../store/index';
import { recentOplog } from '../../services/oplog';

Page({
  data: { content: '', contact: '', withLog: true, seeLog: false, logN: 0, logText: '', busy: false, canSend: false },

  onLoad() {
    const log = recentOplog();
    this.setData({ logN: log.length, withLog: log.length > 0, logText: log.join('\n') });
  },
  onContent(e: WechatMiniprogram.Input) { const v = e.detail.value; this.setData({ content: v, canSend: !!v.trim() }); },
  onContact(e: WechatMiniprogram.Input) { this.setData({ contact: e.detail.value }); },
  onToggleLog() { if (this.data.logN) this.setData({ withLog: !this.data.withLog }); },
  onSeeLog() { this.setData({ seeLog: !this.data.seeLog }); },

  async onSubmit() {
    const d = this.data;
    if (!d.canSend || d.busy) return;
    if (!getState().user.logged) { goLogin(); return; }
    this.setData({ busy: true });
    try {
      await submitFeedback(d.content.trim(), d.contact.trim(), d.withLog ? recentOplog() : null);
      this.setData({ busy: false });
      wx.showModal({ title: '已收到', content: '谢谢你的反馈，我们会尽快处理。留了联系方式的话，有进展会联系你。', showCancel: false, success: () => wx.navigateBack() });
    } catch (e) {
      this.setData({ busy: false });
      wx.showModal({ title: '没提交成功', content: (e as Error).message || '网络错误，稍后再试', showCancel: false });
    }
  }
});
