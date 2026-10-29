// 通知公告：发布、编辑、上下线、删除
import { useEffect, useState } from 'react';
import { Button, DatePicker, Form, Input, Modal, Popconfirm, Space, Switch, Table, Tag } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { deleteNotice, pageNotices, saveNotice } from '../../api/notice';
import type { Notice, PageResult } from '../../types';

interface NoticeFormValues { title: string; content: string; pinned: boolean; enabled: boolean; range?: [Dayjs | null, Dayjs | null] }

const toDateTimeText = (d?: Dayjs | null) => (d ? d.format('YYYY-MM-DD HH:mm:ss') : null);

export default function NoticePage() {
  const [data, setData] = useState<PageResult<Notice>>({ total: 0, list: [] });
  const [editing, setEditing] = useState<Partial<Notice> | null>(null);
  const [form] = Form.useForm<NoticeFormValues>();

  const load = () => pageNotices({ page: 1, size: 100 }).then(setData);
  useEffect(() => {
    load();
  }, []);

  const open = (n?: Notice) => {
    setEditing(n || {});
    form.resetFields();
    form.setFieldsValue(n ? { ...n, range: [dayjs(n.startAt), n.endAt ? dayjs(n.endAt) : null] } : { enabled: true, pinned: false });
  };
  const onSave = async () => {
    const v = await form.validateFields();
    const [start, end] = v.range || [];
    await saveNotice({ id: editing?.id, title: v.title, content: v.content, pinned: v.pinned, enabled: v.enabled, startAt: toDateTimeText(start), endAt: toDateTimeText(end) });
    setEditing(null);
    load();
  };

  return (
    <>
      <Button type="primary" onClick={() => open()} style={{ marginBottom: 16 }}>+ 发布公告</Button>
      <Table<Notice>
        rowKey="id"
        dataSource={data.list}
        columns={[
          { title: '标题', dataIndex: 'title', render: (t: string, n) => <>{n.pinned && <Tag color="gold">置顶</Tag>}{t}</> },
          { title: '生效', render: (_, n) => `${n.startAt} ~ ${n.endAt || '长期'}` },
          { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? <Tag color="green">上线</Tag> : <Tag>下线</Tag>) },
          {
            title: '操作',
            render: (_, n) => (
              <Space>
                <a onClick={() => open(n)}>编辑</a>
                <Popconfirm title="删除这条公告？" onConfirm={() => deleteNotice(n.id).then(load)}><a>删除</a></Popconfirm>
              </Space>
            )
          }
        ]}
      />
      <Modal open={!!editing} title="公告" onOk={onSave} onCancel={() => setEditing(null)} forceRender width={640}>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true, max: 64 }]}><Input /></Form.Item>
          <Form.Item name="content" label="内容（纯文本）" rules={[{ required: true, max: 5000 }]}><Input.TextArea rows={6} showCount maxLength={5000} /></Form.Item>
          <Form.Item name="range" label="生效时间（结束可留空）"><DatePicker.RangePicker showTime allowEmpty={[true, true]} /></Form.Item>
          <Space>
            <Form.Item name="pinned" label="置顶" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="enabled" label="上线" valuePropName="checked"><Switch /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
