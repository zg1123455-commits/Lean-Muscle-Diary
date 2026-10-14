import { useEffect, useState } from 'react';
import { Table, Input, Select, Space, Button, Popconfirm, Tag, Drawer, Descriptions, List, Alert } from 'antd';
import { get, post, Page } from '../api/client';

const ST: Record<number, [string, string]> = { 0: ['正常', 'green'], 1: ['封禁', 'red'], 2: ['注销冷静期', 'orange'], 3: ['已注销', 'default'] };

export default function Users() {
  const [q, setQ] = useState({ page: 1, size: 20, keyword: '', status: undefined as number | undefined });
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
  const [ov, setOv] = useState<{ id: number; d: any } | null>(null);
  const load = () => get<Page<any>>(`/users?page=${q.page}&size=${q.size}&keyword=${encodeURIComponent(q.keyword)}${q.status != null ? '&status=' + q.status : ''}`).then(setData);
  useEffect(() => { load(); }, [q]);
  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search placeholder="用户 ID 或昵称" allowClear onSearch={keyword => setQ({ ...q, page: 1, keyword })} style={{ width: 240 }} />
        <Select placeholder="状态" allowClear style={{ width: 140 }} onChange={status => setQ({ ...q, page: 1, status })} options={Object.entries(ST).map(([k, [l]]) => ({ value: +k, label: l }))} />
      </Space>
      <Table rowKey="id" dataSource={data.list} pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        columns={[
          { title: 'ID', dataIndex: 'id' },
          { title: 'OpenID', dataIndex: 'openid' },
          { title: '昵称', dataIndex: 'nickname' },
          { title: '状态', dataIndex: 'status', render: (s: number) => <Tag color={ST[s][1]}>{ST[s][0]}</Tag> },
          { title: '注册', dataIndex: 'createdAt' },
          { title: '最近登录', dataIndex: 'lastLoginAt' },
          { title: '数据', render: (_: any, r: any) => <a onClick={() => get(`/users/${r.id}/overview`).then(d => setOv({ id: r.id, d }))}>概况</a> },
          { title: '操作', render: (_: any, r: any) => r.status === 0 ? <Popconfirm title="封禁后立即下线，确定？" onConfirm={() => post(`/users/${r.id}/ban`).then(load)}><Button size="small" danger>封禁</Button></Popconfirm>
              : r.status === 1 ? <Button size="small" onClick={() => post(`/users/${r.id}/unban`).then(load)}>解封</Button> : null }
        ]} />
      <Drawer open={!!ov} width={560} title={`用户 ${ov?.id} 的数据概况`} onClose={() => setOv(null)}>
        {ov && <>
          <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="健康类个人信息，本次查看已记入审计日志。仅在处理用户问题时查看。" />
          <Descriptions title="训练" column={2} size="small">
            <Descriptions.Item label="累计">{ov.d.training.workouts} 次</Descriptions.Item>
            <Descriptions.Item label="近 30 天">{ov.d.training.workouts30d} 次</Descriptions.Item>
            <Descriptions.Item label="最近一次">{ov.d.training.lastDate || '—'}</Descriptions.Item>
          </Descriptions>
          <List size="small" dataSource={ov.d.training.recent} renderItem={(x: string) => <List.Item>{x}</List.Item>} style={{ marginBottom: 24 }} />
          <Descriptions title="饮食（近 30 天）" column={2} size="small">
            <Descriptions.Item label="记录">{ov.d.nutrition.meals30d} 条 / {ov.d.nutrition.days30d} 天</Descriptions.Item>
            <Descriptions.Item label="蛋白质日均">{ov.d.nutrition.avgProtein30d} g</Descriptions.Item>
          </Descriptions>
          <List size="small" dataSource={ov.d.nutrition.recent} renderItem={(x: string) => <List.Item>{x}</List.Item>} style={{ marginBottom: 24 }} />
          <Descriptions title="身体（近 30 天）" column={2} size="small">
            <Descriptions.Item label="记录天数">{ov.d.body.days30d}</Descriptions.Item>
            <Descriptions.Item label="最新体重">{ov.d.body.latestWeight != null ? `${ov.d.body.latestWeight} kg（${ov.d.body.latestDate}）` : '—'}</Descriptions.Item>
            <Descriptions.Item label="30 天变化">{ov.d.body.weightChange30d != null ? `${ov.d.body.weightChange30d} kg` : '—'}</Descriptions.Item>
          </Descriptions>
        </>}
      </Drawer>
    </>
  );
}
