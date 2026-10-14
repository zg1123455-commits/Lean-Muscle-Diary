import { useEffect, useState } from 'react';
import { Tabs, Table, Button, Modal, Form, Input, Alert, InputNumber, Space, Tag } from 'antd';
import { get, post, Page } from '../api/client';

export default function Privacy() {
  const [policies, setPolicies] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const [q, setQ] = useState({ page: 1, size: 20, userId: undefined as number | undefined });
  const [consents, setConsents] = useState<Page<any>>({ total: 0, list: [] });
  const load = () => get<any[]>('/privacy/policies').then(setPolicies);
  useEffect(() => { load(); }, []);
  useEffect(() => { get<Page<any>>(`/privacy/consents?page=${q.page}&size=${q.size}${q.userId ? '&userId=' + q.userId : ''}`).then(setConsents); }, [q]);
  const publish = async () => { await post('/privacy/policies', await form.validateFields()); setOpen(false); load(); };
  return <Tabs items={[
    { key: 'p', label: '协议版本', children: <>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="发布新版本后，所有用户下次打开小程序都需要重新同意。同时记得把小程序端 services/config.ts 的 policyVersion 改成相同版本并发版，并在微信后台同步更新《用户隐私保护指引》。" />
      <Button type="primary" onClick={() => setOpen(true)} style={{ marginBottom: 16 }}>发布新版本</Button>
      <Table rowKey="version" dataSource={policies} pagination={false} columns={[
        { title: '版本', dataIndex: 'version', render: (v: number, _: any, i: number) => <>v{v} {i === 0 && <Tag color="green">当前</Tag>}</> },
        { title: '标题', dataIndex: 'title' }, { title: '隐私政策', dataIndex: 'privacyUrl', render: (u: string) => <a href={u} target="_blank" rel="noreferrer">查看</a> },
        { title: '用户协议', dataIndex: 'termsUrl', render: (u: string) => <a href={u} target="_blank" rel="noreferrer">查看</a> }, { title: '生效时间', dataIndex: 'effectiveAt' }
      ]} />
      <Modal open={open} title="发布新版协议" onOk={publish} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="privacyUrl" label="隐私政策地址（https，需登记为业务域名）" rules={[{ required: true, pattern: /^https:\/\// }]}><Input /></Form.Item>
          <Form.Item name="termsUrl" label="用户协议地址" rules={[{ required: true, pattern: /^https:\/\// }]}><Input /></Form.Item>
          <Form.Item name="summary" label="变更摘要"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>
    </> },
    { key: 'c', label: '同意记录', children: <>
      <Space style={{ marginBottom: 16 }}><InputNumber placeholder="用户 ID" style={{ width: 200 }} onChange={v => setQ({ ...q, page: 1, userId: (v as number) || undefined })} /></Space>
      <Table rowKey="id" dataSource={consents.list} pagination={{ current: q.page, pageSize: q.size, total: consents.total, onChange: (page, size) => setQ({ ...q, page, size }) }} columns={[
        { title: '用户', dataIndex: 'userId' }, { title: '协议版本', dataIndex: 'policyVersion' }, { title: '范围', dataIndex: 'scope', render: (s: string) => (s === 'health' ? '敏感信息' : '基础') },
        { title: '同意时间', dataIndex: 'agreedAt' }, { title: '撤回时间', dataIndex: 'revokedAt' }, { title: 'IP', dataIndex: 'ip' }
      ]} />
    </> }
  ]} />;
}
