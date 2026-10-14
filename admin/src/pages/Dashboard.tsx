import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic } from 'antd';
import { get } from '../api/client';

export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { get('/dashboard').then(setD); }, []);
  if (!d) return null;
  const s = (t: string, v: any, suffix?: string) => <Col xs={12} md={6}><Card><Statistic title={t} value={v} suffix={suffix} /></Card></Col>;
  return (
    <Row gutter={[16, 16]}>
      {s('用户总数', d.usersTotal)}{s('今日活跃', d.dau)}{s('近 7 日活跃', d.wau)}{s('封禁 / 注销中', `${d.usersBanned} / ${d.usersDeleting}`)}
      {s('今日 AI 调用', d.ai.calls)}{s('AI 失败率', d.ai.failureRate, '%')}{s('今日 token', d.ai.tokens)}
    </Row>
  );
}
