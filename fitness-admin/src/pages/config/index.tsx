// 系统参数：值都是 JSON。limits 是边界值表（小程序启动时下发，后端始终二次校验）
import { useEffect, useState } from 'react';
import { Alert, Input, message, Modal, Table, Typography } from 'antd';
import { listConfigs, updateConfig } from '../../api/config';
import type { ConfigItem } from '../../types';

const prettyJson = (v: string) => {
  try {
    return JSON.stringify(JSON.parse(v), null, 2);
  } catch {
    return v;
  }
};

export default function ConfigPage() {
  const [list, setList] = useState<ConfigItem[]>([]);
  const [editing, setEditing] = useState<ConfigItem | null>(null);
  const [value, setValue] = useState('');

  const load = () => listConfigs().then(setList);
  useEffect(() => {
    load();
  }, []);

  const onSave = async () => {
    try {
      JSON.parse(value);
    } catch {
      message.error('不是合法 JSON');
      return;
    }
    await updateConfig(editing!.key, value, editing!.remark);
    message.success('已保存，1 秒内所有实例生效');
    setEditing(null);
    load();
  };

  return (
    <>
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="修改会记入审计日志。边界值（limits）改小前请确认不会让已有数据无法保存。" />
      <Table<ConfigItem>
        rowKey="key"
        dataSource={list}
        pagination={false}
        columns={[
          { title: '参数', dataIndex: 'key', width: 200 },
          { title: '说明', dataIndex: 'remark' },
          { title: '值', dataIndex: 'value', ellipsis: true, render: (v: string) => <Typography.Text code>{v.length > 80 ? v.slice(0, 80) + '…' : v}</Typography.Text> },
          { title: '更新时间', dataIndex: 'updatedAt', width: 180 },
          { title: '操作', width: 80, render: (_, r) => <a onClick={() => { setEditing(r); setValue(prettyJson(r.value)); }}>编辑</a> }
        ]}
      />
      <Modal open={!!editing} title={editing?.key} width={760} onOk={onSave} onCancel={() => setEditing(null)}>
        <Typography.Paragraph type="secondary">{editing?.remark}</Typography.Paragraph>
        <Input.TextArea value={value} onChange={e => setValue(e.target.value)} autoSize={{ minRows: 10, maxRows: 30 }} style={{ fontFamily: 'monospace' }} />
      </Modal>
    </>
  );
}
