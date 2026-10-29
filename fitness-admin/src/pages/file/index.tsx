// 文件管理：用户上传的头像、AI 识图照片、体检报告（打开文件会记审计）
import { useEffect, useState } from 'react';
import { Alert, Input, Popconfirm, Select, Space, Table } from 'antd';
import { deleteFile, getFileUrl, pageFiles } from '../../api/file';
import { FILE_PURPOSES, isUserId } from '../../utils/constants';
import type { FileMeta, PageResult } from '../../types';

export default function FilePage() {
  const [q, setQ] = useState({ page: 1, size: 20, purpose: '', userId: '' });
  const [data, setData] = useState<PageResult<FileMeta>>({ total: 0, list: [] });

  const load = () => pageFiles(q).then(setData);
  useEffect(() => {
    load();
  }, [q]);

  const openFile = (id: string) => getFileUrl(id).then(url => window.open(url, '_blank', 'noopener'));

  return (
    <>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="用户文件属于个人信息。打开文件会记入审计日志，仅在处理投诉、内容安全时查看。" />
      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="用途" allowClear style={{ width: 140 }} onChange={v => setQ({ ...q, page: 1, purpose: v || '' })} options={FILE_PURPOSES} />
        <Input.Search placeholder="用户 ID" allowClear style={{ width: 240 }} onSearch={v => setQ({ ...q, page: 1, userId: isUserId(v.trim()) ? v.trim() : '' })} />
      </Space>
      <Table<FileMeta>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        columns={[
          { title: 'ID', dataIndex: 'id' },
          { title: '用户', dataIndex: 'userId' },
          { title: '用途', dataIndex: 'purpose', render: (p: string) => FILE_PURPOSES.find(x => x.value === p)?.label || p },
          { title: '类型', dataIndex: 'contentType' },
          { title: '大小', dataIndex: 'size', render: (s: number) => (s / 1024).toFixed(0) + ' KB' },
          { title: '上传时间', dataIndex: 'createdAt' },
          {
            title: '操作',
            render: (_, f) => (
              <Space>
                <a onClick={() => openFile(f.id)}>查看</a>
                <Popconfirm title="删除后不可恢复，确定？" onConfirm={() => deleteFile(f.id).then(load)}><a>删除</a></Popconfirm>
              </Space>
            )
          }
        ]}
      />
    </>
  );
}
