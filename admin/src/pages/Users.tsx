import { useEffect, useState } from 'react';
import { Table, Input, Select, Space, Button, Popconfirm, Tag } from 'antd';
import { get, post, Page } from '../api/client';

const ST: Record<number, [string, string]> = { 0: ['正常', 'green'], 1: ['封禁', 'red'], 2: ['注销冷静期', 'orange'], 3: ['已注销', 'default'] };

export default function Users() {
  const [q, setQ] = useState({ page: 1, size: 20, keyword: '', status: undefined as number | undefined });
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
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
          { title: '操作', render: (_: any, r: any) => r.status === 0 ? <Popconfirm title="封禁后立即下线，确定？" onConfirm={() => post(`/users/${r.id}/ban`).then(load)}><Button size="small" danger>封禁</Button></Popconfirm>
              : r.status === 1 ? <Button size="small" onClick={() => post(`/users/${r.id}/unban`).then(load)}>解封</Button> : null }
        ]} />
    </>
  );
}
