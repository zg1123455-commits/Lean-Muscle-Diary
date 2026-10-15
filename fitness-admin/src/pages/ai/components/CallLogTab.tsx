// 调用日志：不保存对话内容，只记录调用方、场景、用量和耗时
import { useEffect, useState } from 'react';
import { Input, Select, Space, Table, Tag, Typography } from 'antd';
import { pageCallLogs } from '../../../api/ai';
import type { AiCallLog, PageResult } from '../../../types';

export default function CallLogTab() {
  const [q, setQ] = useState({ page: 1, size: 20, scene: '', success: '' });
  const [data, setData] = useState<PageResult<AiCallLog>>({ total: 0, list: [] });

  useEffect(() => {
    pageCallLogs(q).then(setData);
  }, [q]);

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input placeholder="场景编码" allowClear onChange={e => setQ({ ...q, page: 1, scene: e.target.value })} style={{ width: 160 }} />
        <Select
          placeholder="结果"
          allowClear
          style={{ width: 120 }}
          onChange={v => setQ({ ...q, page: 1, success: v || '' })}
          options={[{ value: 'true', label: '成功' }, { value: 'false', label: '失败' }]}
        />
      </Space>
      <Table<AiCallLog>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        columns={[
          { title: '时间', dataIndex: 'createdAt' },
          { title: '用户', dataIndex: 'userId' },
          { title: '场景', dataIndex: 'scene' },
          { title: '模型', dataIndex: 'model' },
          { title: 'token', render: (_, r) => `${r.promptTokens} + ${r.completionTokens}` },
          { title: '耗时', dataIndex: 'latencyMs', render: (v: number) => v + ' ms' },
          { title: '结果', render: (_, r) => (r.success ? <Tag color="green">成功</Tag> : <Tag color="red">{r.error || '失败'}</Tag>) }
        ]}
      />
      <Typography.Paragraph type="secondary">日志不保存对话内容，只记录调用方、场景、用量和耗时。</Typography.Paragraph>
    </>
  );
}
