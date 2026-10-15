// 隐私与协议：发布新版协议（用户需重新同意）、查看同意记录
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Space, Table, Tabs, Tag } from 'antd';
import { listPolicies, pageConsents, publishPolicy } from '../../api/privacy';
import { isUserId } from '../../utils/constants';
import type { PageResult, PrivacyConsent, PrivacyPolicy, PrivacyPolicyForm } from '../../types';

export default function PrivacyPage() {
  return (
    <Tabs
      items={[
        { key: 'policy', label: '协议版本', children: <PolicyTab /> },
        { key: 'consent', label: '同意记录', children: <ConsentTab /> }
      ]}
    />
  );
}

function PolicyTab() {
  const [list, setList] = useState<PrivacyPolicy[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<PrivacyPolicyForm>();

  const load = () => listPolicies().then(setList);
  useEffect(() => {
    load();
  }, []);

  const onPublish = async () => {
    await publishPolicy(await form.validateFields());
    setOpen(false);
    load();
  };

  return (
    <>
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="发布新版本后，所有用户下次打开小程序都需要重新同意。记得在微信公众平台同步更新《用户隐私保护指引》。"
      />
      <Button type="primary" onClick={() => setOpen(true)} style={{ marginBottom: 16 }}>发布新版本</Button>
      <Table<PrivacyPolicy>
        rowKey="version"
        dataSource={list}
        pagination={false}
        columns={[
          { title: '版本', dataIndex: 'version', render: (v: number, _, i) => <>v{v} {i === 0 && <Tag color="green">当前</Tag>}</> },
          { title: '标题', dataIndex: 'title' },
          { title: '隐私政策', dataIndex: 'privacyUrl', render: (u: string) => <a href={u} target="_blank" rel="noreferrer">查看</a> },
          { title: '用户协议', dataIndex: 'termsUrl', render: (u: string) => <a href={u} target="_blank" rel="noreferrer">查看</a> },
          { title: '生效时间', dataIndex: 'effectiveAt' }
        ]}
      />
      <Modal open={open} title="发布新版协议" onOk={onPublish} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="privacyUrl" label="隐私政策地址（https）" rules={[{ required: true, pattern: /^https:\/\// }]}><Input /></Form.Item>
          <Form.Item name="termsUrl" label="用户协议地址（https）" rules={[{ required: true, pattern: /^https:\/\// }]}><Input /></Form.Item>
          <Form.Item name="summary" label="变更摘要"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function ConsentTab() {
  const [q, setQ] = useState({ page: 1, size: 20, userId: '' });
  const [data, setData] = useState<PageResult<PrivacyConsent>>({ total: 0, list: [] });

  useEffect(() => {
    pageConsents(q).then(setData);
  }, [q]);

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search placeholder="用户 ID" allowClear style={{ width: 240 }} onSearch={v => setQ({ ...q, page: 1, userId: isUserId(v.trim()) ? v.trim() : '' })} />
      </Space>
      <Table<PrivacyConsent>
        rowKey="id"
        dataSource={data.list}
        pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }}
        columns={[
          { title: '用户', dataIndex: 'userId' },
          { title: '协议版本', dataIndex: 'policyVersion' },
          { title: '范围', dataIndex: 'scope', render: (s: string) => (s === 'health' ? '敏感信息' : '基础') },
          { title: '同意时间', dataIndex: 'agreedAt' },
          { title: '撤回时间', dataIndex: 'revokedAt' },
          { title: 'IP', dataIndex: 'ip' }
        ]}
      />
    </>
  );
}
