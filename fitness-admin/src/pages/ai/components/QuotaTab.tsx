// 调用次数：内置 AI 每人每天免费次数、全站每天 token 上限。
// 就是「系统参数」里的 ai.dailyFree、ai.dailyTokenCap，这里给一个好填的表单（读写同一个接口，修改同样记审计日志）
import { useEffect, useState } from 'react';
import { Alert, Button, Form, InputNumber, message } from 'antd';
import { listConfigs, updateConfig } from '../../../api/config';
import { useAuth } from '../../../store/AuthContext';
import type { ConfigItem } from '../../../types';

const FIELDS = [
  { key: 'ai.dailyFree', label: '每人每天免费次数', min: 1, max: 1000, extra: '用完后当天不能再用内置 AI，次日 0 点恢复。保存后立即生效，小程序下次调用 AI 或重新打开时更新显示。' },
  { key: 'ai.dailyTokenCap', label: '全站每天 token 上限', min: 10000, max: 1000000000, extra: '超过后当天内置 AI 暂停并告警，防止费用失控。开启思考模式的用户会用掉更多 token。' }
] as const;

export default function QuotaTab() {
  const { me } = useAuth();
  const canWrite = !!me?.perms.includes('config:write');
  const [items, setItems] = useState<ConfigItem[]>([]);
  const [form] = Form.useForm<Record<string, number>>();

  const load = () =>
    listConfigs().then(list => {
      setItems(list);
      form.setFieldsValue(Object.fromEntries(FIELDS.map(f => [f.key, Number(list.find(c => c.key === f.key)?.value)])));
    });
  useEffect(() => {
    load();
  }, []);

  const onSave = async () => {
    const v = await form.validateFields();
    for (const f of FIELDS) {
      const old = items.find(c => c.key === f.key);
      if (old && Number(old.value) === v[f.key]) continue;
      await updateConfig(f.key, String(v[f.key]), old?.remark);
    }
    message.success('已保存，1 秒内所有实例生效');
    load();
  };

  return (
    <>
      {!canWrite && <Alert type="info" showIcon style={{ marginBottom: 16 }} message="你的角色只能查看，修改需要「修改系统参数与边界值」权限。" />}
      <Form form={form} layout="vertical" style={{ maxWidth: 520 }} disabled={!canWrite}>
        {FIELDS.map(f => (
          <Form.Item key={f.key} name={f.key} label={f.label} extra={f.extra} rules={[{ required: true }]}>
            <InputNumber min={f.min} max={f.max} precision={0} style={{ width: 240 }} />
          </Form.Item>
        ))}
        <Button type="primary" onClick={onSave}>保存</Button>
      </Form>
    </>
  );
}
