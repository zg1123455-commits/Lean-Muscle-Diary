import { useEffect, useState } from 'react';
import { Table, Select, InputNumber, Space, Popconfirm, Alert } from 'antd';
import { get, del, Page } from '../api/client';

export default function Files() {
  const [q, setQ] = useState({ page: 1, size: 20, purpose: '', userId: undefined as number | undefined });
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
  const load = () => get<Page<any>>(`/files?page=${q.page}&size=${q.size}${q.purpose ? '&purpose=' + q.purpose : ''}${q.userId ? '&userId=' + q.userId : ''}`).then(setData);
  useEffect(() => { load(); }, [q]);
  const view = (id: string) => get<string>(`/files/${id}/url`).then(u => window.open(u, '_blank', 'noopener'));
  return (
    <>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="用户文件属于个人信息。打开文件会记入审计日志，仅在处理投诉、内容安全时查看。" />
      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="用途" allowClear style={{ width: 140 }} onChange={v => setQ({ ...q, page: 1, purpose: v || '' })} options={[{ value: 'avatar', label: '头像' }, { value: 'ai', label: 'AI 识图' }, { value: 'health', label: '体检报告' }]} />
        <InputNumber placeholder="用户 ID" style={{ width: 200 }} onChange={v => setQ({ ...q, page: 1, userId: (v as number) || undefined })} />
      </Space>
      <Table rowKey="id" dataSource={data.list} pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }} columns={[
        { title: 'ID', dataIndex: 'id' }, { title: '用户', dataIndex: 'userId' }, { title: '用途', dataIndex: 'purpose' }, { title: '类型', dataIndex: 'contentType' },
        { title: '大小', dataIndex: 'size', render: (s: number) => (s / 1024).toFixed(0) + ' KB' }, { title: '上传时间', dataIndex: 'createdAt' },
        { title: '操作', render: (_: any, f: any) => <Space><a onClick={() => view(f.id)}>查看</a><Popconfirm title="删除后不可恢复，确定？" onConfirm={() => del(`/files/${f.id}`).then(load)}><a>删除</a></Popconfirm></Space> }
      ]} />
    </>
  );
}
