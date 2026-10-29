// 功能开关：关闭后小程序里对应入口隐藏；灰度比例按用户 ID 稳定分桶；白名单用户始终开放
import { useEffect, useState } from 'react';
import { Button, Input, InputNumber, message, Switch, Table } from 'antd';
import { listFlags, saveFlag } from '../../api/config';
import { isUserId } from '../../utils/constants';
import type { FeatureFlag } from '../../types';

type Row = FeatureFlag & { dirty?: boolean };

export default function FlagPage() {
  const [list, setList] = useState<Row[]>([]);

  const load = () => listFlags().then(setList);
  useEffect(() => {
    load();
  }, []);

  const patchFlag = (code: string, p: Partial<FeatureFlag>) => setList(list.map(f => (f.code === code ? { ...f, ...p, dirty: true } : f)));
  const onSave = ({ dirty, ...flag }: Row) =>
    saveFlag(flag).then(() => {
      message.success('已生效');
      load();
    });

  return (
    <Table<Row>
      rowKey="code"
      dataSource={list}
      pagination={false}
      columns={[
        { title: '功能', render: (_, f) => <>{f.name} <span style={{ color: '#999' }}>{f.code}</span></> },
        { title: '开关', render: (_, f) => <Switch checked={f.enabled} onChange={enabled => patchFlag(f.code, { enabled })} /> },
        { title: '灰度比例 %', render: (_, f) => <InputNumber min={0} max={100} value={f.rolloutPercent} onChange={v => patchFlag(f.code, { rolloutPercent: v ?? 100 })} /> },
        {
          title: '白名单用户 ID（逗号分隔）',
          render: (_, f) => (
            <Input
              value={(f.whitelist || []).join(',')}
              onChange={e => patchFlag(f.code, { whitelist: e.target.value.split(',').map(s => s.trim()).filter(isUserId) })}
            />
          )
        },
        { title: '说明', dataIndex: 'remark' },
        { title: '', render: (_, f) => f.dirty && <Button type="primary" size="small" onClick={() => onSave(f)}>保存</Button> }
      ]}
    />
  );
}
