import { useEffect, useState } from 'react';
import { Tabs, Table, Button, Modal, Form, Input, InputNumber, Switch, Select, Space, Tag, Typography, message, Drawer } from 'antd';
import { get, post, put, Page } from '../api/client';

// 只支持 DeepSeek：deepseek-flash 文字和图片都能处理（默认），deepseek-v4-pro 更强、更慢更贵
const MODELS = [{ value: 'deepseek-flash', label: 'deepseek-flash（默认，支持图片）' }, { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro' }];

// AI 服务配置：服务商（Key 加密存储，只显示打码）、场景路由、提示词版本、调用日志
export default function Ai() {
  return <Tabs items={[
    { key: 'p', label: '服务商', children: <Providers /> },
    { key: 's', label: '场景路由', children: <Scenes /> },
    { key: 't', label: '提示词', children: <Prompts /> },
    { key: 'l', label: '调用日志', children: <Logs /> }
  ]} />;
}

function Providers() {
  const [list, setList] = useState<any[]>([]);
  const [edit, setEdit] = useState<any | null>(null);
  const [form] = Form.useForm();
  const load = () => get<any[]>('/ai/providers').then(setList);
  useEffect(() => { load(); }, []);
  const open = (p?: any) => { setEdit(p || {}); form.setFieldsValue(p ? { ...p, apiKey: '' } : { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', defaultModel: 'deepseek-flash', enabled: false, timeoutMs: 30000, pricePerMTokens: 0 }); };
  const save = async () => { const v = await form.validateFields(); await post('/ai/providers', { ...v, id: edit?.id }); message.success('已保存'); setEdit(null); load(); };
  return (
    <>
      <Button type="primary" onClick={() => open()} style={{ marginBottom: 16 }}>+ 新增服务商</Button>
      <Table rowKey="id" dataSource={list} pagination={false} columns={[
        { title: '名称', dataIndex: 'name' }, { title: '接口地址', dataIndex: 'baseUrl', ellipsis: true }, { title: '默认模型', dataIndex: 'defaultModel' },
        { title: 'Key', dataIndex: 'apiKeyMasked', render: (k: string) => k || <Typography.Text type="secondary">未填</Typography.Text> },
        { title: '状态', dataIndex: 'enabled', render: (e: boolean) => e ? <Tag color="green">启用</Tag> : <Tag>停用</Tag> },
        { title: '操作', render: (_: any, r: any) => <Space><a onClick={() => open(r)}>编辑</a><a onClick={() => post<string>(`/ai/providers/${r.id}/test`).then(t => message.info(t, 6))}>测试</a></Space> }
      ]} />
      <Modal open={!!edit} title={edit?.id ? '编辑服务商' : '新增服务商'} onOk={save} onCancel={() => setEdit(null)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, max: 32 }]}><Input /></Form.Item>
          <Form.Item name="baseUrl" label="接口地址（只支持 DeepSeek）" rules={[{ required: true, pattern: /^https:\/\/api\.deepseek\.com\/?$/, message: '只能是 https://api.deepseek.com' }]}><Input placeholder="https://api.deepseek.com" /></Form.Item>
          <Form.Item name="apiKey" label={edit?.id ? 'API Key（留空不修改）' : 'API Key'}><Input.Password autoComplete="new-password" /></Form.Item>
          <Form.Item name="defaultModel" label="默认模型" rules={[{ required: true }]}><Select options={MODELS} /></Form.Item>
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

function Scenes() {
  const [list, setList] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [edit, setEdit] = useState<any | null>(null);
  const [form] = Form.useForm();
  const load = () => { get<any[]>('/ai/scenes').then(setList); get<any[]>('/ai/providers').then(setProviders); };
  useEffect(() => { load(); }, []);
  const pOpts = providers.map(p => ({ value: p.id, label: p.name }));
  const name = (id: number) => providers.find(p => p.id === id)?.name || '—';
  const save = async () => { await put('/ai/scenes', { ...edit, ...(await form.validateFields()) }); message.success('已保存，所有实例立即生效'); setEdit(null); load(); };
  return (
    <>
      <Table rowKey="code" dataSource={list} pagination={false} columns={[
        { title: '场景', render: (_: any, r: any) => <>{r.name} <Typography.Text type="secondary">{r.code}</Typography.Text></> },
        { title: '服务商', dataIndex: 'providerId', render: name }, { title: '模型', dataIndex: 'model', render: (m: string) => m || '默认' },
        { title: '备用', dataIndex: 'fallbackProviderId', render: (id: number) => (id ? name(id) : '—') },
        { title: '识图', dataIndex: 'vision', render: (v: boolean) => (v ? '是' : '') }, { title: '输入上限', dataIndex: 'maxInputChars' },
        { title: '状态', dataIndex: 'enabled', render: (e: boolean) => e ? <Tag color="green">开</Tag> : <Tag>关</Tag> },
        { title: '操作', render: (_: any, r: any) => <a onClick={() => { setEdit(r); form.setFieldsValue(r); }}>编辑</a> }
      ]} />
      <Modal open={!!edit} title={`场景 · ${edit?.name}`} onOk={save} onCancel={() => setEdit(null)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="providerId" label="服务商"><Select options={pOpts} allowClear /></Form.Item>
          <Form.Item name="model" label="模型（留空用服务商默认）"><Select options={MODELS} allowClear /></Form.Item>
          <Form.Item name="fallbackProviderId" label="主服务商失败时切到"><Select options={pOpts} allowClear /></Form.Item>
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

function Prompts() {
  const [scenes, setScenes] = useState<any[]>([]);
  const [scene, setScene] = useState<string>('chat');
  const [list, setList] = useState<any[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [view, setView] = useState<any | null>(null);
  useEffect(() => { get<any[]>('/ai/scenes').then(setScenes); }, []);
  const load = () => get<any[]>(`/ai/prompts?scene=${scene}`).then(setList);
  useEffect(() => { load(); }, [scene]);
  const active = list.find(p => p.status === 'active');
  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Select value={scene} onChange={setScene} style={{ width: 220 }} options={scenes.map(s => ({ value: s.code, label: `${s.name} · ${s.code}` }))} />
        <Button type="primary" onClick={() => setDraft(active?.systemPrompt || '')}>基于生效版本新建</Button>
      </Space>
      <Table rowKey="id" dataSource={list} pagination={false} columns={[
        { title: '版本', dataIndex: 'version', render: (v: number) => 'v' + v },
        { title: '状态', dataIndex: 'status', render: (s: string) => <Tag color={s === 'active' ? 'green' : s === 'draft' ? 'blue' : 'default'}>{{ active: '生效中', draft: '草稿', archived: '已归档' }[s]}</Tag> },
        { title: '内容', dataIndex: 'systemPrompt', ellipsis: true },
        { title: '创建时间', dataIndex: 'createdAt' },
        { title: '操作', render: (_: any, r: any) => <Space><a onClick={() => setView(r)}>查看 / 对比</a>{r.status !== 'active' && <a onClick={() => post(`/ai/prompts/${r.id}/publish`).then(() => { message.success(r.status === 'draft' ? '已发布' : '已回滚到 v' + r.version); load(); })}>{r.status === 'draft' ? '发布' : '回滚到此版'}</a>}</Space> }
      ]} />
      <Modal open={draft !== null} title="新建提示词版本（保存为草稿，发布后生效）" width={760} onCancel={() => setDraft(null)}
        onOk={() => post('/ai/prompts', { scene, systemPrompt: draft }).then(() => { setDraft(null); load(); })}>
        <Input.TextArea value={draft || ''} onChange={e => setDraft(e.target.value)} autoSize={{ minRows: 12 }} maxLength={8000} showCount />
      </Modal>
      <Drawer open={!!view} width={900} title={view ? `v${view.version} 与生效版本对比` : ''} onClose={() => setView(null)}>
        {view && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div><Typography.Title level={5}>v{view.version}</Typography.Title><pre style={{ whiteSpace: 'pre-wrap' }}>{view.systemPrompt}</pre></div>
          <div><Typography.Title level={5}>生效中 {active ? 'v' + active.version : '（无）'}</Typography.Title><pre style={{ whiteSpace: 'pre-wrap' }}>{active?.systemPrompt}</pre></div>
        </div>}
      </Drawer>
    </>
  );
}

function Logs() {
  const [q, setQ] = useState({ page: 1, size: 20, scene: '', success: '' });
  const [data, setData] = useState<Page<any>>({ total: 0, list: [] });
  useEffect(() => { get<Page<any>>(`/ai/logs?page=${q.page}&size=${q.size}${q.scene ? '&scene=' + q.scene : ''}${q.success ? '&success=' + q.success : ''}`).then(setData); }, [q]);
  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input placeholder="场景编码" allowClear onChange={e => setQ({ ...q, page: 1, scene: e.target.value })} style={{ width: 160 }} />
        <Select placeholder="结果" allowClear style={{ width: 120 }} onChange={v => setQ({ ...q, page: 1, success: v || '' })} options={[{ value: 'true', label: '成功' }, { value: 'false', label: '失败' }]} />
      </Space>
      <Table rowKey="id" dataSource={data.list} pagination={{ current: q.page, pageSize: q.size, total: data.total, onChange: (page, size) => setQ({ ...q, page, size }) }} columns={[
        { title: '时间', dataIndex: 'createdAt' }, { title: '用户', dataIndex: 'userId' }, { title: '场景', dataIndex: 'scene' }, { title: '模型', dataIndex: 'model' },
        { title: 'token', render: (_: any, r: any) => `${r.promptTokens} + ${r.completionTokens}` }, { title: '耗时', dataIndex: 'latencyMs', render: (v: number) => v + ' ms' },
        { title: '结果', render: (_: any, r: any) => r.success ? <Tag color="green">成功</Tag> : <Tag color="red">{r.error || '失败'}</Tag> }
      ]} />
      <Typography.Paragraph type="secondary">日志不保存对话内容，只记录调用方、场景、用量和耗时。</Typography.Paragraph>
    </>
  );
}
