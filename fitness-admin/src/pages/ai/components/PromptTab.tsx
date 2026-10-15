// 提示词版本：新建草稿 → 发布；可回滚到任一历史版本；查看时与生效版本并排对比
import { useEffect, useState } from 'react';
import { Button, Drawer, Input, message, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { createPrompt, listPrompts, listScenes, publishPrompt } from '../../../api/ai';
import { PROMPT_STATUS } from '../../../utils/constants';
import type { AiScene, Prompt } from '../../../types';

export default function PromptTab() {
  const [scenes, setScenes] = useState<AiScene[]>([]);
  const [scene, setScene] = useState('chat');
  const [list, setList] = useState<Prompt[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Prompt | null>(null);

  useEffect(() => {
    listScenes().then(setScenes);
  }, []);
  const load = () => listPrompts(scene).then(setList);
  useEffect(() => {
    load();
  }, [scene]);

  const active = list.find(p => p.status === 'active');
  const onPublish = (p: Prompt) =>
    publishPrompt(p.id).then(() => {
      message.success(p.status === 'draft' ? '已发布' : '已回滚到 v' + p.version);
      load();
    });
  const onCreate = () =>
    createPrompt(scene, draft || '').then(() => {
      setDraft(null);
      load();
    });

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Select value={scene} onChange={setScene} style={{ width: 220 }} options={scenes.map(s => ({ value: s.code, label: `${s.name} · ${s.code}` }))} />
        <Button type="primary" onClick={() => setDraft(active?.systemPrompt || '')}>基于生效版本新建</Button>
      </Space>
      <Table<Prompt>
        rowKey="id"
        dataSource={list}
        pagination={false}
        columns={[
          { title: '版本', dataIndex: 'version', render: (v: number) => 'v' + v },
          { title: '状态', dataIndex: 'status', render: (s: string) => <Tag color={PROMPT_STATUS[s].color}>{PROMPT_STATUS[s].label}</Tag> },
          { title: '内容', dataIndex: 'systemPrompt', ellipsis: true },
          { title: '创建时间', dataIndex: 'createdAt' },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <a onClick={() => setViewing(r)}>查看 / 对比</a>
                {r.status !== 'active' && <a onClick={() => onPublish(r)}>{r.status === 'draft' ? '发布' : '回滚到此版'}</a>}
              </Space>
            )
          }
        ]}
      />
      <Modal open={draft !== null} title="新建提示词版本（保存为草稿，发布后生效）" width={760} onCancel={() => setDraft(null)} onOk={onCreate}>
        <Input.TextArea value={draft || ''} onChange={e => setDraft(e.target.value)} autoSize={{ minRows: 12 }} maxLength={8000} showCount />
      </Modal>
      <Drawer open={!!viewing} width={900} title={viewing ? `v${viewing.version} 与生效版本对比` : ''} onClose={() => setViewing(null)}>
        {viewing && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <Typography.Title level={5}>v{viewing.version}</Typography.Title>
              <pre style={{ whiteSpace: 'pre-wrap' }}>{viewing.systemPrompt}</pre>
            </div>
            <div>
              <Typography.Title level={5}>生效中 {active ? 'v' + active.version : '（无）'}</Typography.Title>
              <pre style={{ whiteSpace: 'pre-wrap' }}>{active?.systemPrompt}</pre>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
