// 用户管理：搜索、封禁 / 解封、查看健康数据概况（查看会记审计）
import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Input, List, Popconfirm, Select, Space, Table, Tag } from 'antd';
import { banUser, getUserOverview, pageUsers, unbanUser } from '../../api/user';
import { USER_STATUS } from '../../utils/constants';
import type { AppUser, PageResult, UserOverview } from '../../types';

export default function UserPage() {
  const [q, setQ] = useState({ page: 1, size: 20, keyword: '', status: undefined as number | undefined });
  const [data, setData] = useState<PageResult<AppUser>>({ total: 0, list: [] });
  const [overview, setOverview] = useState<{ id: string; data: UserOverview } | null>(null);

  const load = () => pageUsers(q).then(setData);
  useEffect(() => {
    load();
  }, [q]);

  const showOverview = (id: string) => getUserOverview(id).then(d => setOverview({ id, data: d }));

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search placeholder="用户 ID 或昵称" allowClear onSearch={keyword => setQ({ ...q, page: 1, keyword })} style={{ width: 240 }} />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 140 }}
          onChange={status => setQ({ ...q, page: 1, status })}
          options={Object.entries(USER_STATUS).map(([k, v]) => ({ value: +k, label: v.label }))}
        />
      </Space>
      <Table<AppUser>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        columns={[
          { title: 'ID', dataIndex: 'id' },
          { title: 'OpenID', dataIndex: 'openid' },
          { title: '昵称', dataIndex: 'nickname' },
          { title: '手机号', dataIndex: 'phone', render: (v: string | null) => v || '—' },
          { title: '状态', dataIndex: 'status', render: (s: number) => <Tag color={USER_STATUS[s].color}>{USER_STATUS[s].label}</Tag> },
          { title: '注册', dataIndex: 'createdAt' },
          { title: '最近登录', dataIndex: 'lastLoginAt' },
          { title: '数据', render: (_, r) => <a onClick={() => showOverview(r.id)}>概况</a> },
          {
            title: '操作',
            render: (_, r) =>
              r.status === 0 ? (
                <Popconfirm title="封禁后立即下线，确定？" onConfirm={() => banUser(r.id).then(load)}>
                  <Button size="small" danger>封禁</Button>
                </Popconfirm>
              ) : r.status === 1 ? (
                <Button size="small" onClick={() => unbanUser(r.id).then(load)}>解封</Button>
              ) : null
          }
        ]}
      />
      <Drawer open={!!overview} width={560} title={`用户 ${overview?.id} 的数据概况`} onClose={() => setOverview(null)}>
        {overview && <OverviewContent d={overview.data} />}
      </Drawer>
    </>
  );
}

function OverviewContent({ d }: { d: UserOverview }) {
  return (
    <>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="健康类个人信息，本次查看已记入审计日志。仅在处理用户问题时查看。" />
      <Descriptions title="训练" column={2} size="small">
        <Descriptions.Item label="累计">{d.training.workouts} 次</Descriptions.Item>
        <Descriptions.Item label="近 30 天">{d.training.workouts30d} 次</Descriptions.Item>
        <Descriptions.Item label="最近一次">{d.training.lastDate || '—'}</Descriptions.Item>
      </Descriptions>
      <List size="small" dataSource={d.training.recent} renderItem={x => <List.Item>{x}</List.Item>} style={{ marginBottom: 24 }} />
      <Descriptions title="饮食（近 30 天）" column={2} size="small">
        <Descriptions.Item label="记录">{d.nutrition.meals30d} 条 / {d.nutrition.days30d} 天</Descriptions.Item>
        <Descriptions.Item label="蛋白质日均">{d.nutrition.avgProtein30d} g</Descriptions.Item>
      </Descriptions>
      <List size="small" dataSource={d.nutrition.recent} renderItem={x => <List.Item>{x}</List.Item>} style={{ marginBottom: 24 }} />
      <Descriptions title="身体（近 30 天）" column={2} size="small">
        <Descriptions.Item label="记录天数">{d.body.days30d}</Descriptions.Item>
        <Descriptions.Item label="最新体重">{d.body.latestWeight != null ? `${d.body.latestWeight} kg（${d.body.latestDate}）` : '—'}</Descriptions.Item>
        <Descriptions.Item label="30 天变化">{d.body.weightChange30d != null ? `${d.body.weightChange30d} kg` : '—'}</Descriptions.Item>
      </Descriptions>
    </>
  );
}
