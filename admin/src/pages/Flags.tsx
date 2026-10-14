import { useEffect, useState } from 'react';
import { Table, Switch, InputNumber, Input, Button, message, Space } from 'antd';
import { get, put } from '../api/client';

// 功能开关：关闭后小程序里对应入口隐藏；灰度比例按用户 ID 稳定分桶；白名单用户始终开放
export default function Flags() {
  const [list, setList] = useState<any[]>([]);
  const load = () => get<any[]>('/flags').then(setList);
  useEffect(() => { load(); }, []);
  const set = (code: string, patch: any) => setList(list.map(f => (f.code === code ? { ...f, ...patch, dirty: true } : f)));
  const save = (f: any) => put('/flags', { code: f.code, name: f.name, enabled: f.enabled, rolloutPercent: f.rolloutPercent, whitelist: f.whitelist, remark: f.remark }).then(() => { message.success('已生效'); load(); });
  return (
    <Table rowKey="code" dataSource={list} pagination={false} columns={[
      { title: '功能', render: (_: any, f: any) => <>{f.name} <span style={{ color: '#999' }}>{f.code}</span></> },
      { title: '开关', render: (_: any, f: any) => <Switch checked={f.enabled} onChange={enabled => set(f.code, { enabled })} /> },
      { title: '灰度比例 %', render: (_: any, f: any) => <InputNumber min={0} max={100} value={f.rolloutPercent} onChange={v => set(f.code, { rolloutPercent: v ?? 100 })} /> },
      { title: '白名单用户 ID（逗号分隔）', render: (_: any, f: any) => <Input value={(f.whitelist || []).join(',')} onChange={e => set(f.code, { whitelist: e.target.value.split(',').map(s => s.trim()).filter(s => /^\d+$/.test(s)).map(Number) })} /> },
      { title: '说明', dataIndex: 'remark' },
      { title: '', render: (_: any, f: any) => <Space>{f.dirty && <Button type="primary" size="small" onClick={() => save(f)}>保存</Button>}</Space> }
    ]} />
  );
}
