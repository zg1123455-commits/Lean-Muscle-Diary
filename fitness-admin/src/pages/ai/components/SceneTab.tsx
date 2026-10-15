// 场景路由：每个 AI 场景用哪个服务商、模型、失败时切到哪个备用
import { useEffect, useState } from 'react';
import { Form, InputNumber, message, Modal, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import { listProviders, listScenes, saveScene } from '../../../api/ai';
import { AI_MODELS } from '../../../utils/constants';
import type { AiProvider, AiScene } from '../../../types';

export default function SceneTab() {
  const [list, setList] = useState<AiScene[]>([]);
  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [editing, setEditing] = useState<AiScene | null>(null);
  const [form] = Form.useForm<AiScene>();

  const load = () => {
    listScenes().then(setList);
    listProviders().then(setProviders);
  };
  useEffect(() => {
    load();
  }, []);

  const providerOptions = providers.map(p => ({ value: p.id, label: p.name }));
  const providerName = (id: string | null) => (id ? providers.find(p => p.id === id)?.name || '—' : '—');

  const onSave = async () => {
    const v = await form.validateFields();
    // 清空的选择框是 undefined，转成 null 让后端清掉
    await saveScene({ ...editing!, ...v, providerId: v.providerId ?? null, model: v.model ?? null, fallbackProviderId: v.fallbackProviderId ?? null });
    message.success('已保存，所有实例立即生效');
    setEditing(null);
    load();
  };

  return (
    <>
      <Table<AiScene>
        rowKey="code"
        dataSource={list}
        pagination={false}
        columns={[
          { title: '场景', render: (_, r) => <>{r.name} <Typography.Text type="secondary">{r.code}</Typography.Text></> },
          { title: '服务商', dataIndex: 'providerId', render: providerName },
          { title: '模型', dataIndex: 'model', render: (m: string | null) => m || '默认' },
          { title: '备用', dataIndex: 'fallbackProviderId', render: providerName },
          { title: '识图', dataIndex: 'vision', render: (v: boolean) => (v ? '是' : '') },
          { title: '输入上限', dataIndex: 'maxInputChars' },
          { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? <Tag color="green">开</Tag> : <Tag>关</Tag>) },
          { title: '操作', render: (_, r) => <a onClick={() => { setEditing(r); form.resetFields(); form.setFieldsValue(r); }}>编辑</a> }
        ]}
      />
      <Modal open={!!editing} title={`场景 · ${editing?.name}`} onOk={onSave} onCancel={() => setEditing(null)} forceRender>
        <Form form={form} layout="vertical">
          <Form.Item name="providerId" label="服务商"><Select options={providerOptions} allowClear /></Form.Item>
          <Form.Item name="model" label="模型（留空用服务商默认）"><Select options={AI_MODELS} allowClear /></Form.Item>
          <Form.Item name="fallbackProviderId" label="主服务商失败时切到"><Select options={providerOptions} allowClear /></Form.Item>
          <Space wrap>
            <Form.Item name="temperature" label="temperature"><InputNumber min={0} max={2} step={0.1} /></Form.Item>
            <Form.Item name="maxTokens" label="最大输出 token"><InputNumber min={16} max={8192} /></Form.Item>
            <Form.Item name="maxInputChars" label="输入上限（字）"><InputNumber min={100} max={20000} /></Form.Item>
            <Form.Item name="vision" label="识图" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="enabled" label="启用" valuePropName="checked"><Switch /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
