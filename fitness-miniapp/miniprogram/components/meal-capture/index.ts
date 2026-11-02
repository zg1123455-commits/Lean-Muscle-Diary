// 拍照记餐：选照片 / 拍照 → 上传 → AI 认出每样食物、估算份量和蛋白质 → 可以删掉认错的 → 记入这一餐
import { addMeal } from '../../store/actions';
import { getState } from '../../store/index';
import { aiAfter, aiName, aiReady, askAi, parseJson } from '../../services/ai';
import { C } from '../../utils/colors';
import { persistImage, pickImages } from '../../utils/device';
import { MEAL_ITEMS_ASK } from '../../utils/prompts';
import { macrosOf, sumEstimates } from '../../utils/nutrition';
import type { Estimate } from '../../utils/nutrition';

/** [食物, 份量, 蛋白质, 热量, 脂肪 / 碳水 / 膳食纤维] */
type Item = [string, string, number, number, Pick<Estimate, 'fat' | 'carb' | 'fiber'>];
const STEPS = ['认出每道菜', '按碗盘估算份量', '算蛋白质和热量'];

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    /** 记到哪一餐 */
    mealSlot: { type: String, value: '晚餐' }
  },
  data: {
    show: false, stage: '' as '' | 'upload' | 'think' | 'result', img: '', up: 0, kb: 0, step: 0,
    items: [] as Item[], by: '', v: {} as Record<string, any>, backColor: C.n100, checkColor: C.accent, delColor: C.n500
  },
  lifetimes: { detached() { this.stop(); } },
  methods: {
    /** 打开相机 / 相册（页面调用） */
    open() {
      this.stop();
      pickImages(1, { title: '拍这一餐', save: getState().game.mealSave !== false }).then(([p]) => this.upload(persistImage(p))).catch(() => { /* 取消或已提示原因 */ });
    },
    stop() {
      const self = this as any;
      clearInterval(self.upT);
      clearInterval(self.stT);
    },
    /** 上传进度（照片已压缩，进度条只是给用户反馈，真正的上传在 AI 请求里） */
    upload(img: string) {
      this.setData({ show: true, stage: 'upload', img, up: 0, kb: 380 + Math.round(Math.random() * 110) });
      this.triggerEvent('open');
      this.render();
      const self = this as any;
      self.upT = setInterval(() => {
        const up = Math.min(100, this.data.up + 8 + Math.random() * 14);
        this.setData({ up });
        this.render();
        if (up >= 100) { clearInterval(self.upT); setTimeout(() => this.recognize(img), 250); }
      }, 110);
    },
    async recognize(img: string) {
      const self = this as any;
      this.setData({ stage: 'think', step: 0 });
      this.render();
      self.stT = setInterval(() => { if (this.data.step < 2) { this.setData({ step: this.data.step + 1 }); this.render(); } }, 850);
      const wait = new Promise(r => setTimeout(r, 2700));
      let items: Item[] = [], by: string;
      try {
        if (!aiReady()) throw new Error('no ai');
        const t = await askAi({ scene: 'meal_photo', messages: [{ role: 'user', content: [{ type: 'text', text: '识别照片里的饭菜。' + MEAL_ITEMS_ASK }, { type: 'image', path: img }] }] });
        const j = parseJson<{ items: any[] }>(t);
        items = (j.items || []).map(x => [String(x.name), String(x.portion || ''), Math.round(+x.protein || 0), Math.round(+x.kcal || 0), macrosOf(x)] as Item);
        if (!items.length) throw new Error('empty');
        by = '拍照识别 · ' + aiName();
      } catch (e) {
        by = aiReady() ? '没认出来，重拍一张或手动输入' : `${aiAfter()}才能识别照片`;
      }
      await wait;
      clearInterval(self.stT);
      if (this.data.stage === 'think') { this.setData({ stage: 'result', step: 3, items, by }); this.render(); }
    },
    render() {
      const { stage, step, items, mealSlot: slot, up, kb } = this.data, st = stage === 'upload' ? -1 : step;
      const P = items.reduce((a, x) => a + x[2], 0), K = items.reduce((a, x) => a + x[3], 0);
      this.setData({
        v: {
          title: '拍' + slot,
          busy: stage === 'upload' || stage === 'think', result: stage === 'result', uploading: stage === 'upload',
          upPct: Math.round(up), upText: `已压缩到 ${kb} KB · 长边 1080 px`,
          busyTitle: stage === 'upload' ? '正在上传照片' : 'AI 正在看你的' + slot,
          steps: STEPS.map((l, i) => ({ l, done: i < st, cur: i === st, wait: i > st || st < 0, fg: i < st ? C.n300 : i === st ? C.text : C.n500 })),
          items: items.map((x, i) => ({ i, n: x[0], q: x[1], p: x[2] + ' g', kc: x[3] + ' kcal' })),
          count: items.length ? `AI 识别到 ${items.length} 样 · 不对的可以删掉` : '都删掉了，重新来一次',
          total: `${P} g 蛋白质 · ${K} kcal`, saveText: `记入${slot} · +${P} g`, P, K
        }
      });
    },
    onDelete(e: WechatMiniprogram.TouchEvent) {
      const i = Number(e.currentTarget.dataset.i);
      this.setData({ items: this.data.items.filter((_, j) => j !== i) });
      this.render();
    },
    onSave() {
      const { items, by, mealSlot: slot, img } = this.data;
      if (!items.length) return;
      const { P, K } = this.data.v, { fat, carb, fiber } = sumEstimates(items.map(x => ({ p: x[2], kcal: x[3], ...x[4] })));
      this.close();
      addMeal(items.map(x => x[0] + x[1]).join(' '), P, K, by, slot, { fat, carb, fiber, photo: img });
    },
    onRetry() { this.close(); this.open(); },
    close() {
      this.stop();
      this.setData({ show: false, stage: '' });
      this.triggerEvent('close');
    }
  }
});
