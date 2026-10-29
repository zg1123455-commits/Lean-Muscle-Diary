// 数据与账号：导出表格、备份 / 恢复、隐私政策、用户协议、撤回授权、退出登录、注销账号
import { getState, setState } from '../../store/index';
import { connect, disconnect, setVisible, update } from '../../store/connect';
import { note } from '../../store/actions';
import { requestDeletion, revokePrivacy } from '../../services/auth';
import { clearOplog } from '../../services/oplog';
import { exportBackup, exportCsv, importBackup } from '../../services/backup';
import { openDoc, signOut } from '../../services/boot';

Page({
  data: { rows: [], msg: '' } as Record<string, any>,

  onLoad() { connect(this as any); },
  onShow() { setVisible(this as any, true); },
  onHide() { setVisible(this as any, false); },
  onUnload() { disconnect(this as any); },
  render() {
    const logged = !!getState().user.logged;
    update(this as any, {
      rows: [
        ['privacy', '隐私政策', '我们收集什么、怎么用'],
        ['terms', '用户协议', '使用规则和免责说明'],
        ['revoke', '撤回隐私授权', '撤回后需要重新同意才能使用'],
        ...(logged ? [['logout', '退出登录', '本机记录保留，云端数据不变']] : []),
        ['delete', '注销账号', '7 天后永久删除云端全部数据']
      ].map(([k, l, d]) => ({ k, l, d }))
    });
  },

  onCsv() { this.setData({ msg: exportCsv() }); },
  onBackup() { this.setData({ msg: exportBackup() }); },
  onRestore() {
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['json'],
      success: res => {
        try {
          const text = wx.getFileSystemManager().readFileSync(res.tempFiles[0].path, 'utf8') as string;
          this.setData({ msg: importBackup(text) });
        } catch (e) {
          this.setData({ msg: '这个文件不是有效的备份' });
        }
      }
    });
  },

  onRow(e: WechatMiniprogram.TouchEvent) {
    const k = e.currentTarget.dataset.k as string;
    if (k === 'privacy' || k === 'terms') { openDoc(k); return; }
    if (k === 'revoke') {
      wx.showModal({
        title: '撤回隐私授权', content: '撤回后需要重新同意隐私政策才能继续使用。已记录的数据不会删除。', confirmText: '撤回',
        success: r => {
          if (!r.confirm) return;
          revokePrivacy().catch(() => {});
          clearOplog();
          setState({ privacy: false });
          wx.reLaunch({ url: '/pages/privacy/index' });
        }
      });
      return;
    }
    if (k === 'logout') {
      signOut().finally(() => note('已退出登录', ''));
      return;
    }
    if (k === 'delete') {
      wx.showModal({
        title: '注销账号', content: '提交后 7 天内登录可以撤销；7 天后云端的训练、饮食、身体数据会永久删除，不能恢复。', confirmText: '注销', confirmColor: '#e5484d',
        success: r => {
          if (!r.confirm) return;
          requestDeletion().then(() => note('注销申请已提交', '7 天内登录可撤销')).catch(err => note('提交失败', (err as Error).message || '稍后再试'));
        }
      });
    }
  }
});
