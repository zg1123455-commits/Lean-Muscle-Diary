// 动作详情：两张示意图交替播放（起始 / 结束姿势）、目标肌群、步骤、要点、替代动作；可以加到训练计划
import { getState } from '../../store/index';
import { notify } from '../../store/actions';
import { addExercise } from '../../store/plan';
import { cachedCatalog, loadCatalog } from '../../services/catalog';
import type { ExerciseInfo } from '../../services/catalog';
import { SWAP } from '../../utils/constants';
import type { PlanExercise } from '../../utils/constants';
import { EQUIPS } from '../../utils/equipment';
import { haptic } from '../../utils/device';

Page({
  data: { ok: false, x: {} as any, frame: 0, swaps: '' },
  timer: 0 as number,
  code: '',

  onLoad(q: Record<string, string>) {
    this.code = q.code || '';
    this.render();
    loadCatalog('exercise').then(() => this.render());
  },
  onShow() { this.timer = setInterval(() => { if (this.data.x.images && this.data.x.images.length > 1) this.setData({ frame: (this.data.frame + 1) % this.data.x.images.length }); }, 1100) as unknown as number; },
  onHide() { clearInterval(this.timer); },
  onUnload() { clearInterval(this.timer); },

  render() {
    const x = cachedCatalog('exercise').find(e => e.code === this.code) as ExerciseInfo | undefined;
    if (!x) return;
    this.setData({
      ok: true,
      x: {
        ...x, equipL: EQUIPS[x.equip as keyof typeof EQUIPS]?.l || x.equip, range: x.big ? '4–6 次 × 3 组 · 必练' : '8–12 次 × 3 组',
        primaryT: x.primary.join('、'), secondaryT: x.secondary.join('、'), aliasT: x.aliases.join('、')
      },
      swaps: (SWAP[x.name] || []).map(s => s[0]).join('、')
    });
  },

  onPreview() { const im = this.data.x.images || []; if (im.length) wx.previewImage({ urls: im, current: im[this.data.frame] }); },

  /** 加到训练计划：选训练日；已经有了就提示 */
  onAdd() {
    const s = getState(), x = this.data.x as ExerciseInfo;
    wx.showActionSheet({
      itemList: s.plan.map(d => (d.ex.some(e => e.name === x.name) ? `${d.day}（已有）` : `加到${d.day}`)),
      success: r => {
        const d = getState().plan[r.tapIndex];
        if (d.ex.some(e => e.name === x.name)) { notify('已经在计划里', `${d.day}已经有${x.name}了`); return; }
        addExercise(r.tapIndex, { name: x.name, rg: x.big ? 0 : 1, n: 3, req: x.big, equip: x.equip as PlanExercise['equip'] }, false);
        haptic('faint');
        notify('已加到计划', `${d.day} · ${x.name}`);
      }
    });
  }
});
