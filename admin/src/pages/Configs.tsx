import { useEffect, useState } from 'react';
import { Table, Modal, Input, message, Typography, Alert } from 'antd';
import { get, put } from '../api/client';

// 系统参数：值都是 JSON。limits 是边界值表（小程序启动时下发，后端始终二次校验）
export default function Configs() {
  const [list, setList] = useState<any[]>([]);
  const [edit, setEdit] = useState<any | null>(null);
  const [val, setVal] = useState('');
  const load = () => get<any[]>('/configs').then(setList);
  useEffect(() => { load(); }, []);
  const save = async () => {
    try { JSON.parse(val); } catch { message.error('不是合法 JSON'); return; }
    await put(`/configs/${edit.key}`, { value: val, remark: edit.remark });
    message.success('已保存，1 秒内所有实例生效');
    setEdit(null);
    load();
  };
  const pretty = (v: string) => { try { return JSON.stringify(JSON.parse(v), null, 2); } catch { return v; } };
  return (
    <>
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="修改会记入审计日志。边界值（limits）改小前请确认不会让已有数据无法保存。" />
      <Table rowKey="key" dataSource={list} pagination={false} columns={[
        { title: '参数', dataIndex: 'key', width: 200 },
        { title: '说明', dataIndex: 'remark' },
        { title: '值', dataIndex: 'value', ellipsis: true, render: (v: string) => <Typography.Text code>{v.length > 80 ? v.slice(0, 80) + '…' : v}</Typography.Text> },
        { title: '更新时间', dataIndex: 'updatedAt', width: 180 },
        { title: '操作', width: 80, render: (_: any, r: any) => <a onClick={() => { setEdit(r); setVal(pretty(r.value)); }}>编辑</a> }
      ]} />
      <Modal open={!!edit} title={edit?.key} width={760} onOk={save} onCancel={() => setEdit(null)}>
        <Typography.Paragraph type="secondary">{edit?.remark}</Typography.Paragraph>
        <Input.TextArea value={val} onChange={e => setVal(e.target.value)} autoSize={{ minRows: 10, maxRows: 30 }} style={{ fontFamily: 'monospace' }} />
      </Modal>
    </>
  );
}
