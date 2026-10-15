// 「常见说法」弹层：组和次、必练选练、余力、力竭…（引导页、训练页用）
import { GLOSS } from '../../utils/constants';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: { show: { type: Boolean, value: false } },
  data: { list: GLOSS.map(([k, v]) => ({ k, v })) },
  methods: { onClose() { this.triggerEvent('close'); } }
});
