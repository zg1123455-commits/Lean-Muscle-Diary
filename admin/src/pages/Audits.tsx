import { useEffect, useState } from 'react';
import { Table, Input, Space, Tag, Typography } from 'antd';
import { get, Page } from '../api/client';

export default function Audits() {
  const [q, setQ] = useState({ page: 1, size: 20, action: '' });
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
  useEffect(() => { get<Page<any>>(`/system/audits?page=${q.page}&size=${q.size}${q.action ? '&action=' + encodeURIComponent(q.action) : ''}`).then(setData); }, [q]);
  return (
    <>
      <Space style={{ marginBottom: 16 }}><Input.Search placeholder="按操作搜索，如 AI、封禁" allowClear onSearch={action => setQ({ ...q, page: 1, action })} /></Space>
      <Table rowKey="id" dataSource={data.list} pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        expandable={{ expandedRowRender: r => <Typography.Text code style={{ whiteSpace: 'pre-wrap' }}>{r.detail}</Typography.Text> }}
        columns={[
          { title: '时间', dataIndex: 'createdAt' }, { title: '管理员', dataIndex: 'adminName' }, { title: '操作', dataIndex: 'action' },
          { title: '接口', dataIndex: 'target' }, { title: 'IP', dataIndex: 'ip' },
          { title: '结果', dataIndex: 'success', render: (s: boolean) => (s ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag>) },
          { title: '追踪号', dataIndex: 'traceId', render: (t: string) => t && t.slice(0, 8) }
        ]} />
    </>
  );
}
