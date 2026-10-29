// 意见反馈：小程序「我的 → 意见反馈」提交的内容；可看用户附带的操作日志，标记已处理
import { useEffect, useState } from 'react';
import { Input, Modal, Segmented, Space, Table, Tag, Typography } from 'antd';
import { handleFeedback, pageFeedback } from '../../api/feedback';
import type { Feedback, PageResult } from '../../types';

const STATUS: Record<string, number | undefined> = { 待处理: 0, 已处理: 1, 全部: undefined };

export default function FeedbackPage() {
  const [data, setData] = useState<PageResult<Feedback>>({ total: 0, list: [] });
  const [tab, setTab] = useState('待处理');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Feedback | null>(null);
  const [remark, setRemark] = useState('');

  const load = () => pageFeedback({ page, size: 20, status: STATUS[tab] }).then(setData);
  useEffect(() => {
    load();
  }, [tab, page]);

  const open = (f: Feedback) => {
    setViewing(f);
    setRemark(f.remark || '');
  };
  const onHandle = async (done: boolean) => {
    if (!viewing) return;
    await handleFeedback(viewing.id, done, remark || undefined);
    setViewing(null);
    load();
  };

  return (
    <>
      <Segmented options={Object.keys(STATUS)} value={tab} onChange={v => { setTab(String(v)); setPage(1); }} style={{ marginBottom: 16 }} />
      <Table<Feedback>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: page, pageSize: 20, total: data.total, onChange: setPage }}
        columns={[
          { title: '时间', dataIndex: 'createdAt', width: 170 },
          { title: '内容', dataIndex: 'content', ellipsis: true },
          { title: '联系方式', dataIndex: 'contact', width: 160, render: (c: string | null) => c || '—' },
          { title: '日志', dataIndex: 'opLog', width: 80, render: (l: string[]) => (l.length ? `${l.length} 条` : '—') },
          { title: '状态', dataIndex: 'status', width: 90, render: (s: number) => (s ? <Tag color="green">已处理</Tag> : <Tag color="orange">待处理</Tag>) },
          { title: '操作', width: 80, render: (_, f) => <a onClick={() => open(f)}>查看</a> }
        ]}
      />
      <Modal
        open={!!viewing}
        title="意见反馈"
        width={720}
        onCancel={() => setViewing(null)}
        okText={viewing?.status ? '改回待处理' : '标记已处理'}
        onOk={() => onHandle(!viewing?.status)}
      >
        {viewing && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Typography.Text type="secondary">
              {viewing.createdAt} · 用户 {viewing.userId} · 版本 {viewing.appVersion || '—'} · 联系方式 {viewing.contact || '未填'}
            </Typography.Text>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{viewing.content}</Typography.Paragraph>
            {viewing.opLog.length > 0 && (
              <pre style={{ maxHeight: 280, overflow: 'auto', fontSize: 12, background: '#fafafa', padding: 12, margin: 0 }}>{viewing.opLog.join('\n')}</pre>
            )}
            <Input.TextArea rows={2} maxLength={500} placeholder="处理备注（选填）" value={remark} onChange={e => setRemark(e.target.value)} />
          </Space>
        )}
      </Modal>
    </>
  );
}
