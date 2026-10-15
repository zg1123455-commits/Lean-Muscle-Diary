// 服务商：只支持 DeepSeek；Key 留空表示不修改
import { useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, message, Modal, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import { listProviders, saveProvider, testProvider } from '../../../api/ai';
import { AI_MODELS } from '../../../utils/constants';
import type { AiProvider, AiProviderForm } from '../../../types';

const DEFAULTS: AiProviderForm = { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', defaultModel: 'deepseek-flash', enabled: false, timeoutMs: 30000, pricePerMTokens: 0 };

export default function ProviderTab() {
  const [list, setList] = useState<AiProvider[]>([]);
  const [editing, setEditing] = useState<Partial<AiProvider> | null>(null);
  const [form] = Form.useForm<AiProviderForm>();

  const load = () => listProviders().then(setList);
  useEffect(() => {
    load();
  }, []);

  const open = (p?: AiProvider) => {
    setEditing(p || {});
    form.resetFields();
    form.setFieldsValue(p ? { ...p, apiKey: '', remark: p.remark ?? undefined } : DEFAULTS);
  };
  const onSave = async () => {
    const v = await form.validateFields();
    await saveProvider({ ...v, id: editing?.id });
    message.success('已保存');
    setEditing(null);
    load();
  };

  return (
    <>
      <Button type="primary" onClick={() => open()} style={{ marginBottom: 16 }}>+ 新增服务商</Button>
      <Table<AiProvider>
        rowKey="id"
        dataSource={list}
        pagination={false}
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '接口地址', dataIndex: 'baseUrl', ellipsis: true },
          { title: '默认模型', dataIndex: 'defaultModel' },
          { title: 'Key', dataIndex: 'apiKeyMasked', render: (k: string) => k || <Typography.Text type="secondary">未填</Typography.Text> },
          { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>) },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <a onClick={() => open(r)}>编辑</a>
                <a onClick={() => testProvider(r.id).then(t => message.info(t, 6))}>测试</a>
              </Space>
            )
          }
        ]}
      />
      <Modal open={!!editing} title={editing?.id ? '编辑服务商' : '新增服务商'} onOk={onSave} onCancel={() => setEditing(null)} forceRender>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, max: 32 }]}><Input /></Form.Item>
          <Form.Item name="baseUrl" label="接口地址（只支持 DeepSeek）" rules={[{ required: true, pattern: /^https:\/\/api\.deepseek\.com\/?$/, message: '只能是 https://api.deepseek.com' }]}>
            <Input placeholder="https://api.deepseek.com" />
          </Form.Item>
          <Form.Item name="apiKey" label={editing?.id ? 'API Key（留空不修改）' : 'API Key'}><Input.Password autoComplete="new-password" /></Form.Item>
          <Form.Item name="defaultModel" label="默认模型" rules={[{ required: true }]}><Select options={AI_MODELS} /></Form.Item>
          <Space>
            <Form.Item name="timeoutMs" label="超时（毫秒）" rules={[{ required: true }]}><InputNumber min={1000} max={60000} step={1000} /></Form.Item>
            <Form.Item name="pricePerMTokens" label="每百万 token 价格（分）"><InputNumber min={0} /></Form.Item>
            <Form.Item name="enabled" label="启用" valuePropName="checked"><Switch /></Form.Item>
          </Space>
          <Form.Item name="remark" label="备注"><Input /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}
