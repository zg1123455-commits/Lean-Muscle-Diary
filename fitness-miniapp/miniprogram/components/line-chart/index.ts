// 折线图：动作重量曲线（荧光绿）、体重曲线（浅灰）。数据由 utils/chart.ts 的 buildChart 算好，点曲线触发 pick（第几个点）
import type { ChartView } from '../../utils/chart';
import { CHART_W } from '../../utils/chart';

const TONES: Record<string, { line: string; tip: string; glow: string; width: number }> = {
  accent: { line: '#aef512', tip: '#aef512', glow: 'filter:drop-shadow(0 0 6px rgba(174,245,18,0.5))', width: 2.5 },
  body: { line: '#e4e7f5', tip: '#cfd3e5', glow: '', width: 2 }
};

const escapeXml = (v: unknown) => (v == null ? '' : String(v)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svgOf(c: ChartView, tone: string): string {
  const t = TONES[tone] || TONES.accent;
  let o = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${CHART_W} 160' width='${CHART_W}' height='160'>`;
  o += `<polyline points='${c.pts}' fill='none' stroke='${t.line}' stroke-width='${t.width}' stroke-linejoin='round' stroke-linecap='round' style='${t.glow}'></polyline>`;
  c.dots.forEach(d => {
    o += `<circle cx='${d.x}' cy='${d.y}' r='${d.r}' fill='#0d1013' stroke='${t.line}' stroke-width='2'></circle>`;
    o += `<text x='${d.x}' y='156' text-anchor='middle' font-size='10' fill='#8e9398'>${escapeXml(d.d)}</text>`;
  });
  if (c.tipOn) {
    const p = c.tip;
    o += `<line x1='${p.x}' x2='${p.x}' y1='0' y2='142' stroke='#75798c' stroke-dasharray='3 3'></line>`;
    o += `<rect x='${p.rx}' y='${p.ry}' width='108' height='44' rx='8' fill='#171b1f' stroke='${t.tip}'></rect>`;
    o += `<text x='${p.tx}' y='${p.ty1}' font-size='14' font-weight='600' fill='#e9e9ed'>${escapeXml(p.t1)}</text>`;
    o += `<text x='${p.tx}' y='${p.ty2}' font-size='11' fill='#a6abb1'>${escapeXml(p.t2)}</text>`;
  }
  o += '</svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(o).replace(/'/g, '%27');
}

Component({
  options: { virtualHost: true },
  properties: {
    chart: { type: Object, value: null as unknown as ChartView },
    /** accent 动作曲线 / body 体重曲线 */
    tone: { type: String, value: 'accent' }
  },
  data: { src: '', hits: [] as { x: string; w: string; i: number }[] },
  observers: {
    'chart, tone'(c: ChartView | null, tone: string) {
      if (!c || !c.pts) { this.setData({ src: '', hits: [] }); return; }
      this.setData({ src: svgOf(c, tone), hits: c.hits.map((h, i) => ({ i, x: (h.x / CHART_W * 100).toFixed(3), w: (h.w / CHART_W * 100).toFixed(3) })) });
    }
  },
  methods: {
    onHit(e: WechatMiniprogram.TouchEvent) { this.triggerEvent('pick', { i: Number(e.currentTarget.dataset.i) }); }
  }
});
