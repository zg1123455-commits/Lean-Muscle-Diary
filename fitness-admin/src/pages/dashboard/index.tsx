// 数据看板：今日概况 + 用户分析（活跃、使用次数、参与率、留存、时段、漏斗、AI、热门动作、活跃用户）
import { useEffect, useState } from 'react';
import { Card, Col, Row, Segmented, Spin, Statistic, Table, Typography } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { getAnalytics, getDashboard } from '../../api/dashboard';
import type { Analytics, Dashboard } from '../../types';
import { ChartCard, Funnel, HBars, HourHeatmap, LineChart, RetentionTable, SERIES, StackedBars } from './charts';

/** 环比：比上一周期多了多少（上期为 0 时不算百分比） */
function Delta({ cur, prev, unit = '%', points = false }: { cur: number; prev: number; unit?: string; points?: boolean }) {
  if (points) { const d = Math.round((cur - prev) * 10) / 10; return <Change d={d} text={`${Math.abs(d)} 个百分点`} />; }
  if (!prev) return <span style={{ fontSize: 12, color: '#8a8984' }}>{cur ? '上期为 0' : '和上期一样'}</span>;
  const d = Math.round(((cur - prev) / prev) * 100);
  return <Change d={d} text={`${Math.abs(d)}${unit}`} />;
}
const Change = ({ d, text }: { d: number; text: string }) => (
  <span style={{ fontSize: 12, color: '#52514e' }}>
    {d > 0 ? <ArrowUpOutlined /> : d < 0 ? <ArrowDownOutlined /> : null} {d ? text : '持平'}
  </span>
);

function Tile({ title, value, suffix, foot }: { title: string; value: number | string; suffix?: string; foot?: React.ReactNode }) {
  return (
    <Card size="small" style={{ height: '100%' }}>
      <Statistic title={title} value={value} suffix={suffix} valueStyle={{ fontSize: 24 }} />
      <div style={{ minHeight: 18, marginTop: 2 }}>{foot}</div>
    </Card>
  );
}

const DAY_SERIES = [['workout', '训练'], ['meal', '饮食'], ['body', '身体数据'], ['diary', '手记'], ['ai', 'AI']] as const;

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [days, setDays] = useState(30);
  const [a, setA] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { getDashboard().then(setData); }, []);
  useEffect(() => {
    let live = true;
    setLoading(true);
    getAnalytics(days).then(r => { if (live) setA(r); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [days]);

  const s = a?.summary, dates = a ? a.daily.map(d => d.date) : [], label = `近 ${days} 天`;
  const col = (title: string, dataIndex: string) => ({ title, dataIndex });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        <Segmented options={[{ label: '近 7 天', value: 7 }, { label: '近 30 天', value: 30 }, { label: '近 90 天', value: 90 }]} value={days} onChange={v => setDays(v as number)} />
        {loading && <Spin size="small" />}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>活跃 = 当天产生过记录或用过 AI。不登录的用户数据只在手机，这里统计不到。</Typography.Text>
      </div>

      {s && a && (
        <>
          <Row gutter={[12, 12]}>
            <Col xs={12} md={6}><Tile title="用户总数" value={s.usersTotal} foot={data ? <span style={{ fontSize: 12, color: '#52514e' }}>封禁 {data.usersBanned} · 注销中 {data.usersDeleting}</span> : null} /></Col>
            <Col xs={12} md={6}><Tile title={`新增用户（${label}）`} value={s.newUsers} foot={<Delta cur={s.newUsers} prev={s.newUsersPrev} />} /></Col>
            <Col xs={12} md={6}><Tile title="今日活跃" value={s.dau} foot={<>较昨天 <Delta cur={s.dau} prev={s.dauPrev} /></>} /></Col>
            <Col xs={12} md={6}><Tile title="近 7 天活跃" value={s.wau} foot={<>较前 7 天 <Delta cur={s.wau} prev={s.wauPrev} /></>} /></Col>
            <Col xs={12} md={6}><Tile title="近 30 天活跃" value={s.mau} foot={<>较前 30 天 <Delta cur={s.mau} prev={s.mauPrev} /></>} /></Col>
            <Col xs={12} md={6}><Tile title={`参与率（${label}）`} value={s.participation} suffix="%" foot={<Delta cur={s.participation} prev={s.participationPrev} points />} /></Col>
            <Col xs={12} md={6}><Tile title="粘性（日活 / 月活）" value={s.stickiness} suffix="%" foot={<Delta cur={s.stickiness} prev={s.stickinessPrev} points />} /></Col>
            <Col xs={12} md={6}><Tile title={`使用次数（${label}）`} value={s.uses} foot={<>人均 {s.avgUses} 次 · <Delta cur={s.uses} prev={s.usesPrev} /></>} /></Col>
          </Row>

          <Row gutter={[12, 12]}>
            <Col xs={24} lg={12}>
              <ChartCard title="活跃用户趋势" desc="每天活跃人数，和截至当天的 7 天活跃人数" legend={[{ name: '日活', color: SERIES[0] }, { name: '7 天活跃', color: SERIES[1] }]}
                table={{ columns: [col('日期', 'date'), col('日活', 'dau'), col('7 天活跃', 'wau')], rows: a.daily }}>
                <LineChart dates={dates} series={[{ name: '日活', color: SERIES[0], values: a.daily.map(d => d.dau) }, { name: '7 天活跃', color: SERIES[1], values: a.daily.map(d => d.wau) }]} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="每日使用次数" desc="每天新增的记录和 AI 调用，按功能分开" legend={DAY_SERIES.map(([, n], i) => ({ name: n, color: SERIES[i] }))}
                table={{ columns: [col('日期', 'date'), ...DAY_SERIES.map(([k, n]) => col(n, k))], rows: a.daily }}>
                <StackedBars dates={dates} series={DAY_SERIES.map(([k, n], i) => ({ name: n, color: SERIES[i], values: a.daily.map(d => d[k]) }))} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="新增用户" desc="每天新注册（登录过）的人数" table={{ columns: [col('日期', 'date'), col('新增', 'newUsers')], rows: a.daily }}>
                <StackedBars dates={dates} series={[{ name: '新增', color: SERIES[0], values: a.daily.map(d => d.newUsers) }]} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="功能参与率" desc={`${label}活跃用户里，用过每个功能的比例`}
                table={{ columns: [col('功能', 'name'), col('用过的人', 'users'), col('占比 %', 'pct'), col('使用次数', 'uses')], rows: a.features }}>
                <HBars unit="%" rows={a.features.map(f => ({ label: f.name, value: f.pct, note: `${f.users} 人` }))} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="转化漏斗" desc="从注册到养成使用习惯，每一步留下多少人">
                <Funnel steps={a.funnel} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="活跃天数分布" desc={`${label}里，用户来了几天`} table={{ columns: [col('活跃天数', 'label'), col('人数', 'users')], rows: a.frequency }}>
                <HBars unit=" 人" rows={a.frequency.map(b => ({ label: b.label, value: b.users }))} />
              </ChartCard>
            </Col>
            <Col xs={24}>
              <ChartCard title="新用户留存" desc="按注册周分组，注册后每一周还有多少比例的人活跃（颜色越深越高）">
                <RetentionTable rows={a.retention} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={14}>
              <ChartCard title="活跃时段" desc={`${label}的使用集中在一周的什么时候`}
                table={{ columns: [col('周几（0 = 周一）', 'weekday'), col('小时', 'hour'), col('次数', 'uses')], rows: a.hours }}>
                <HourHeatmap cells={a.hours} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={10}>
              <ChartCard title="AI 各场景调用" desc={`${label}共 ${s.aiCalls} 次，失败率 ${s.aiFailRate}%`}
                table={{ columns: [col('场景', 'name'), col('调用', 'calls'), col('失败', 'failures'), col('平均耗时 ms', 'avgMs')], rows: a.aiScenes }}>
                <HBars unit=" 次" rows={a.aiScenes.map(x => ({ label: x.name, value: x.calls, note: x.failures ? `失败 ${x.failures}` : undefined }))} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="热门动作 Top 10" desc={`${label}记录组数最多的动作`} table={{ columns: [col('动作', 'name'), col('人数', 'users'), col('组数', 'sets')], rows: a.topExercises }}>
                <HBars unit=" 组" rows={a.topExercises.map(x => ({ label: x.name, value: x.sets, note: `${x.users} 人` }))} />
              </ChartCard>
            </Col>
            <Col xs={24} lg={12}>
              <ChartCard title="最活跃用户 Top 10" desc={`${label}按活跃天数排序`}>
                <Table size="small" pagination={false} rowKey="id" dataSource={a.topUsers} scroll={{ x: 'max-content' }} columns={[
                  { title: '用户', render: (_, u) => u.nickname || `…${u.id.slice(-6)}` }, { title: '活跃天数', dataIndex: 'activeDays' }, { title: '使用次数', dataIndex: 'uses' }, { title: '最近活跃', dataIndex: 'lastDate' }
                ]} />
              </ChartCard>
            </Col>
          </Row>
        </>
      )}

      {data && (
        <Row gutter={[12, 12]}>
          <Col xs={12} md={8}><Tile title="今日 AI 调用" value={data.ai.calls} /></Col>
          <Col xs={12} md={8}><Tile title="今日 AI 失败率" value={data.ai.failureRate} suffix="%" /></Col>
          <Col xs={24} md={8}><Tile title="今日 token" value={data.ai.tokens} /></Col>
        </Row>
      )}
    </div>
  );
}
