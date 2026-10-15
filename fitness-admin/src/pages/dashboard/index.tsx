// 数据看板：用户数、活跃、AI 调用
import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic } from 'antd';
import { getDashboard } from '../../api/dashboard';
import type { Dashboard } from '../../types';

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    getDashboard().then(setData);
  }, []);

  if (!data) return null;
  const items: [string, number | string, string?][] = [
    ['用户总数', data.usersTotal],
    ['今日活跃', data.dau],
    ['近 7 日活跃', data.wau],
    ['封禁 / 注销中', `${data.usersBanned} / ${data.usersDeleting}`],
    ['今日 AI 调用', data.ai.calls],
    ['AI 失败率', data.ai.failureRate, '%'],
    ['今日 token', data.ai.tokens]
  ];
  return (
    <Row gutter={[16, 16]}>
      {items.map(([title, value, suffix]) => (
        <Col xs={12} md={6} key={title}>
          <Card>
            <Statistic title={title} value={value} suffix={suffix} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}
