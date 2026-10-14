import { useState } from 'react';
import { Card, Form, Input, Button, message, Space, Typography } from 'antd';
import QRCode from 'qrcode';
import { post, Me } from '../api/client';

export default function Account({ me, onChange }: { me: Me; onChange: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [form] = Form.useForm();
  const changePwd = async () => {
    const v = await form.validateFields();
    if (v.newPassword !== v.confirm) { message.error('两次输入不一致'); return; }
    await post('/auth/password', { oldPassword: v.oldPassword, newPassword: v.newPassword });
    message.success('密码已修改');
    form.resetFields();
    onChange();
  };
  const setup = async () => { const r = await post<{ uri: string }>('/auth/totp/setup'); setQr(await QRCode.toDataURL(r.uri, { margin: 1, width: 200 })); };
  const confirm = async () => { await post('/auth/totp/confirm', { code }); message.success('二次验证已开启'); setQr(null); onChange(); };
  return (
    <Space direction="vertical" size={16} style={{ maxWidth: 520, width: '100%' }}>
      <Card title="修改密码">
        <Form form={form} layout="vertical">
          <Form.Item name="oldPassword" label="原密码" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Form.Item name="newPassword" label="新密码（至少 12 位，含字母、数字、符号）" rules={[{ required: true, min: 12 }]}><Input.Password autoComplete="new-password" /></Form.Item>
          <Form.Item name="confirm" label="再输一次" rules={[{ required: true }]}><Input.Password autoComplete="new-password" /></Form.Item>
          <Button type="primary" onClick={changePwd}>保存</Button>
        </Form>
      </Card>
      <Card title="二次验证">
        {me.totpEnabled ? <Typography.Text type="success">已开启。登录时需要输入身份验证器上的 6 位数字。</Typography.Text> : qr ? (
          <Space direction="vertical">
            <Typography.Text>用身份验证器（如「腾讯身份验证器」小程序、Google Authenticator）扫码，然后输入显示的 6 位数字：</Typography.Text>
            <img src={qr} alt="二次验证二维码" width={200} height={200} />
            <Space><Input value={code} onChange={e => setCode(e.target.value)} maxLength={6} style={{ width: 140 }} /><Button type="primary" onClick={confirm}>确认开启</Button></Space>
          </Space>
        ) : <Button onClick={setup} disabled={me.mustChangePwd}>开启二次验证</Button>}
      </Card>
    </Space>
  );
}
