import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Switch, DatePicker, Space, Popconfirm, Tag } from 'antd';
import dayjs from 'dayjs';
import { get, post, del, Page } from '../api/client';

export default function Notices() {
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
  const [edit, setEdit] = useState<any | null>(null);
  const [form] = Form.useForm();
  const load = () => get<Page<any>>('/notices?page=1&size=100').then(setData);
  useEffect(() => { load(); }, []);
  const open = (n?: any) => { setEdit(n || {}); form.setFieldsValue(n ? { ...n, range: [dayjs(n.startAt), n.endAt ? dayjs(n.endAt) : null] } : { enabled: true, pinned: false }); };
  const save = async () => {
    const v = await form.validateFields(), [s, e] = v.range || [];
    const fmt = (d: any) => (d ? d.format('YYYY-MM-DD HH:mm:ss') : null);
    await post('/notices', { id: edit?.id, title: v.title, content: v.content, pinned: v.pinned, enabled: v.enabled, startAt: fmt(s), endAt: fmt(e) });
    setEdit(null);
    load();
  };
  return (
    <>
      <Button type="primary" onClick={() => open()} style={{ marginBottom: 16 }}>+ 发布公告</Button>
      <Table rowKey="id" dataSource={data.list} columns={[
        { title: '标题', dataIndex: 'title', render: (t: string, n: any) => <>{n.pinned && <Tag color="gold">置顶</Tag>}{t}</> },
        { title: '生效', render: (_: any, n: any) => `${n.startAt} ~ ${n.endAt || '长期'}` },
        { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? <Tag color="green">上线</Tag> : <Tag>下线</Tag>) },
        { title: '操作', render: (_: any, n: any) => <Space><a onClick={() => open(n)}>编辑</a><Popconfirm title="删除这条公告？" onConfirm={() => del(`/notices/${n.id}`).then(load)}><a>删除</a></Popconfirm></Space> }
      ]} />
      <Modal open={!!edit} title="公告" onOk={save} onCancel={() => setEdit(null)} destroyOnClose width={640}>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true, max: 64 }]}><Input /></Form.Item>
          <Form.Item name="content" label="内容（纯文本）" rules={[{ required: true, max: 5000 }]}><Input.TextArea rows={6} showCount maxLength={5000} /></Form.Item>
          <Form.Item name="range" label="生效时间（结束可留空）"><DatePicker.RangePicker showTime allowEmpty={[true, true]} /></Form.Item>
          <Space><Form.Item name="pinned" label="置顶" valuePropName="checked"><Switch /></Form.Item><Form.Item name="enabled" label="上线" valuePropName="checked"><Switch /></Form.Item></Space>
        </Form>
      </Modal>
    </>
  );
}
