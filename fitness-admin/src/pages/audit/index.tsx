// 审计日志：后台所有写操作和敏感查看都在这里（参数中的密码、Key 已打码）
import { useEffect, useState } from 'react';
import { Input, Space, Table, Tag, Typography } from 'antd';
import { pageAudits } from '../../api/system';
import type { AuditLog, PageResult } from '../../types';

export default function AuditPage() {
  const [q, setQ] = useState({ page: 1, size: 20, action: '' });
  const [data, setData] = useState<PageResult<AuditLog>>({ total: 0, list: [] });

  useEffect(() => {
    pageAudits(q).then(setData);
  }, [q]);

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search placeholder="按操作搜索，如 AI、封禁" allowClear onSearch={action => setQ({ ...q, page: 1, action })} />
      </Space>
      <Table<AuditLog>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        expandable={{ expandedRowRender: r => <Typography.Text code style={{ whiteSpace: 'pre-wrap' }}>{r.detail}</Typography.Text> }}
        columns={[
          { title: '时间', dataIndex: 'createdAt' },
          { title: '管理员', dataIndex: 'adminName' },
          { title: '操作', dataIndex: 'action' },
          { title: '接口', dataIndex: 'target' },
          { title: 'IP', dataIndex: 'ip' },
          { title: '结果', dataIndex: 'success', render: (s: boolean) => (s ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag>) },
          { title: '追踪号', dataIndex: 'traceId', render: (t: string | null) => t && t.slice(0, 8) }
        ]}
      />
    </>
  );
}
