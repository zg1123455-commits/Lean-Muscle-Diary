// 数据看板的图表：不引第三方库，用 SVG / HTML 画。规则：一张图一个纵轴；两个系列以上有图例；每张图可切到表格；悬停看数字。
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Card, Empty, Segmented, Table } from 'antd';

export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'];
const INK = '#0b0b0b', INK2 = '#52514e', MUTED = '#8a8984', GRID = '#ecebe6', BLUE = '42,120,214';

/** 量容器宽度，图跟着窗口变 */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ob = new ResizeObserver(e => setW(e[0].contentRect.width));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  return [ref, w] as const;
}

/** 纵轴上限取整：1 / 2 / 5 × 10ⁿ */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
const num = (v: number) => v.toLocaleString('zh-CN');
const md = (d: string) => d.slice(5).replace('-', '/');

export interface TableView { columns: { title: string; dataIndex: string }[]; rows: Record<string, string | number>[] }

/** 图表卡片：标题、一句说明、图 / 表切换 */
export function ChartCard({ title, desc, table, legend, children }: { title: string; desc?: string; table?: TableView; legend?: { name: string; color: string }[]; children: ReactNode }) {
  const [mode, setMode] = useState('图');
  return (
    <Card size="small" styles={{ body: { padding: 16 } }} style={{ height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: INK }}>{title}</div>
          {desc && <div style={{ fontSize: 12, color: INK2, marginTop: 2 }}>{desc}</div>}
        </div>
        {table && <Segmented size="small" options={['图', '表']} value={mode} onChange={v => setMode(v as string)} />}
      </div>
      {mode === '表' && table ? (
        <Table size="small" pagination={false} scroll={{ y: 280, x: 'max-content' }} rowKey="__k" columns={table.columns} dataSource={table.rows.map((r, i) => ({ ...r, __k: i }))} />
      ) : (
        <>
          {legend && legend.length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 8 }}>
              {legend.map(l => (
                <span key={l.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: INK2 }}>
                  <i style={{ width: 10, height: 10, borderRadius: 3, background: l.color }} />{l.name}
                </span>
              ))}
            </div>
          )}
          {children}
        </>
      )}
    </Card>
  );
}

/** 悬停提示：跟着鼠标，靠右时翻到左边 */
function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = x > width - 170;
  return (
    <div style={{ position: 'absolute', top: Math.max(0, y), left: left ? undefined : x + 12, right: left ? width - x + 12 : undefined, pointerEvents: 'none', zIndex: 5, background: '#fff', border: `1px solid ${GRID}`, borderRadius: 8, boxShadow: '0 4px 14px rgba(0,0,0,.1)', padding: '6px 10px', fontSize: 12, color: INK, whiteSpace: 'nowrap' }}>
      {children}
    </div>
  );
}
const TipRow = ({ color, name, value }: { color?: string; name: string; value: string | number }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, lineHeight: '20px' }}>
    {color && <i style={{ width: 8, height: 8, borderRadius: 2, background: color }} />}
    <span style={{ color: INK2, flex: 1 }}>{name}</span><b style={{ fontWeight: 600, marginLeft: 12 }}>{value}</b>
  </div>
);

export interface Series { name: string; color: string; values: number[] }
const M = { l: 36, r: 12, t: 8, b: 24 };

/** 坐标轴：横网格 + 日期（标签自动抽稀） */
function Axes({ dates, w, h, max, xAt }: { dates: string[]; w: number; h: number; max: number; xAt: (i: number) => number }) {
  const every = Math.max(1, Math.ceil(dates.length / Math.max(2, Math.floor(w / 60))));
  return (
    <>
      {[0, 0.5, 1].map(f => {
        const y = M.t + (h - M.t - M.b) * (1 - f);
        return <g key={f}><line x1={M.l} x2={w - M.r} y1={y} y2={y} stroke={GRID} /><text x={M.l - 6} y={y + 4} textAnchor="end" fontSize={11} fill={MUTED}>{num(Math.round(max * f))}</text></g>;
      })}
      {dates.map((d, i) => (i % every === 0 ? <text key={d} x={xAt(i)} y={h - 6} textAnchor="middle" fontSize={11} fill={MUTED}>{md(d)}</text> : null))}
    </>
  );
}

/** 折线图：十字线 + 所有系列的数值 */
export function LineChart({ dates, series, height = 240 }: { dates: string[]; series: Series[]; height?: number }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
  const xAt = (i: number) => (dates.length < 2 ? M.l : M.l + (i * (w - M.l - M.r)) / (dates.length - 1));
  const yAt = (v: number) => M.t + (height - M.t - M.b) * (1 - v / max);
  return (
    <div ref={ref} style={{ position: 'relative', height }}>
      {w > 0 && (
        <svg width={w} height={height} onMouseLeave={() => setHover(null)} onMouseMove={e => {
          const box = e.currentTarget.getBoundingClientRect(), i = Math.round(((e.clientX - box.left - M.l) / (w - M.l - M.r)) * (dates.length - 1));
          setHover(Math.max(0, Math.min(dates.length - 1, i)));
        }}>
          <Axes dates={dates} w={w} h={height} max={max} xAt={xAt} />
          {hover != null && <line x1={xAt(hover)} x2={xAt(hover)} y1={M.t} y2={height - M.b} stroke={MUTED} strokeDasharray="3 3" />}
          {series.map(s => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={s.values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ')} />)}
          {hover != null && series.map(s => <circle key={s.name} cx={xAt(hover)} cy={yAt(s.values[hover])} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />)}
        </svg>
      )}
      {hover != null && (
        <Tip x={xAt(hover)} y={8} width={w}>
          <div style={{ color: MUTED, marginBottom: 2 }}>{dates[hover]}</div>
          {series.map(s => <TipRow key={s.name} color={s.color} name={s.name} value={num(s.values[hover])} />)}
        </Tip>
      )}
    </div>
  );
}

/** 堆叠柱状图（只有一个系列时就是普通柱状图）：段间留 2px，顶部圆角 */
export function StackedBars({ dates, series, height = 240 }: { dates: string[]; series: Series[]; height?: number }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const totals = dates.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  const max = niceMax(Math.max(1, ...totals));
  const band = (w - M.l - M.r) / Math.max(1, dates.length), bw = Math.max(2, Math.min(28, band * 0.7));
  const xAt = (i: number) => M.l + band * (i + 0.5), plot = height - M.t - M.b;
  return (
    <div ref={ref} style={{ position: 'relative', height }}>
      {w > 0 && (
        <svg width={w} height={height} onMouseLeave={() => setHover(null)}>
          <Axes dates={dates} w={w} h={height} max={max} xAt={xAt} />
          {dates.map((d, i) => {
            let y = height - M.b;
            const segs = series.filter(s => s.values[i] > 0);
            return (
              <g key={d}>
                <rect x={xAt(i) - band / 2} y={M.t} width={band} height={plot} fill={hover === i ? 'rgba(0,0,0,.04)' : 'transparent'} onMouseEnter={() => setHover(i)} />
                {segs.map((s, k) => {
                  const h = Math.max(2, (s.values[i] / max) * plot) - (k < segs.length - 1 ? 2 : 0), top = y - h;
                  y = top - 2;
                  const r = k === segs.length - 1 ? Math.min(4, bw / 2, h) : 0, x = xAt(i) - bw / 2;
                  return <path key={s.name} pointerEvents="none" fill={s.color} d={`M${x},${top + h}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${top + h}Z`} />;
                })}
              </g>
            );
          })}
        </svg>
      )}
      {hover != null && (
        <Tip x={xAt(hover)} y={8} width={w}>
          <div style={{ color: MUTED, marginBottom: 2 }}>{dates[hover]}</div>
          {series.map(s => <TipRow key={s.name} color={s.color} name={s.name} value={num(s.values[hover])} />)}
          {series.length > 1 && <TipRow name="合计" value={num(totals[hover])} />}
        </Tip>
      )}
    </div>
  );
}

/** 横向条形图：直接标数字，不用纵轴 */
export function HBars({ rows, unit = '', color = SERIES[0] }: { rows: { label: string; value: number; note?: string }[]; unit?: string; color?: string }) {
  if (!rows.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="这段时间还没有数据" />;
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {rows.map(r => (
        <div key={r.label} title={r.note} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px, 30%) 1fr auto', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span style={{ color: INK2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
          <div style={{ height: 12, background: '#f4f3ef', borderRadius: 4 }}>
            <div style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 3 : 0, height: '100%', background: color, borderRadius: 4 }} />
          </div>
          <span style={{ color: INK, fontVariantNumeric: 'tabular-nums' }}>{num(r.value)}{unit}{r.note && <span style={{ color: MUTED, marginLeft: 6, fontSize: 12 }}>{r.note}</span>}</span>
        </div>
      ))}
    </div>
  );
}

/** 单元格底色：同一蓝色深浅表示大小；深底用白字 */
const cellBg = (t: number) => `rgba(${BLUE},${t <= 0 ? 0.04 : 0.1 + 0.9 * t})`;
const cellFg = (t: number) => (t > 0.55 ? '#fff' : INK);

/** 活跃时段热力图：行 = 周几，列 = 小时 */
export function HourHeatmap({ cells }: { cells: { weekday: number; hour: number; uses: number }[] }) {
  const [tip, setTip] = useState<string>('');
  const map = new Map(cells.map(c => [`${c.weekday}-${c.hour}`, c.uses])), max = Math.max(1, ...cells.map(c => c.uses));
  const WD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `34px repeat(24, 1fr)`, gap: 2, fontSize: 11, color: MUTED }} onMouseLeave={() => setTip('')}>
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ textAlign: 'center' }}>{h % 3 === 0 ? h : ''}</span>)}
        {WD.map((d, w) => [
          <span key={d} style={{ lineHeight: '20px' }}>{d}</span>,
          ...Array.from({ length: 24 }, (_, h) => {
            const v = map.get(`${w}-${h}`) || 0;
            return <div key={`${w}-${h}`} onMouseEnter={() => setTip(`${d} ${h}:00–${h + 1}:00 · ${num(v)} 次`)} style={{ height: 20, borderRadius: 3, background: cellBg(v / max) }} />;
          })
        ])}
      </div>
      <div style={{ height: 20, marginTop: 6, fontSize: 12, color: INK2 }}>{tip || '把鼠标移到格子上看次数，颜色越深使用越多'}</div>
    </div>
  );
}

/** 留存表：行 = 注册周，列 = 注册后第几周 */
export function RetentionTable({ rows }: { rows: { week: string; size: number; weeks: (number | null)[] }[] }) {
  const n = rows[0] ? rows[0].weeks.length : 0;
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `64px 48px repeat(${n}, minmax(44px, 1fr))`, gap: 2, fontSize: 12, minWidth: 480 }}>
        <span style={{ color: MUTED }}>注册周</span><span style={{ color: MUTED }}>人数</span>
        {Array.from({ length: n }, (_, k) => <span key={k} style={{ color: MUTED, textAlign: 'center' }}>{k === 0 ? '当周' : `第 ${k} 周`}</span>)}
        {rows.map(r => [
          <span key={r.week} style={{ lineHeight: '28px', color: INK2 }}>{r.week}</span>,
          <span key={r.week + 'n'} style={{ lineHeight: '28px', color: INK2 }}>{r.size}</span>,
          ...r.weeks.map((v, k) => (
            <div key={r.week + k} style={{ height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3, background: v == null ? 'transparent' : cellBg(v / 100), color: v == null ? MUTED : cellFg(v / 100) }}>
              {v == null ? '' : `${Math.round(v)}%`}
            </div>
          ))
        ])}
      </div>
    </div>
  );
}

/** 转化漏斗：每一步相对第一步的比例，以及相对上一步的转化率 */
export function Funnel({ steps }: { steps: { name: string; users: number }[] }) {
  const top = Math.max(1, steps[0] ? steps[0].users : 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].users : 0;
        return (
          <div key={s.name} style={{ fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
              <span style={{ color: INK2 }}>{s.name}</span>
              <span style={{ color: INK, fontVariantNumeric: 'tabular-nums' }}>{num(s.users)} 人<span style={{ color: MUTED, marginLeft: 8, fontSize: 12 }}>{i ? `上一步的 ${prev ? Math.round((s.users / prev) * 100) : 0}%` : ''}</span></span>
            </div>
            <div style={{ height: 14, background: '#f4f3ef', borderRadius: 4 }}><div style={{ width: `${(s.users / top) * 100}%`, minWidth: s.users ? 3 : 0, height: '100%', background: SERIES[0], borderRadius: 4 }} /></div>
          </div>
        );
      })}
    </div>
  );
}
