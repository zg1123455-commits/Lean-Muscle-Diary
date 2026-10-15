// 账号安全：修改自己的密码、开启二次验证（TOTP）
import { useState } from 'react';
import { Button, Card, Form, Input, message, Space, Typography } from 'antd';
import QRCode from 'qrcode';
import { changePassword, confirmTotp, setupTotp } from '../../api/auth';
import { useAuth } from '../../store/AuthContext';

interface PasswordForm { oldPassword: string; newPassword: string; confirm: string }

export default function AccountPage() {
  const { me, reload } = useAuth();
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [form] = Form.useForm<PasswordForm>();

  const onChangePassword = async () => {
    const v = await form.validateFields();
    if (v.newPassword !== v.confirm) {
      message.error('两次输入不一致');
      return;
    }
    await changePassword(v.oldPassword, v.newPassword);
    message.success('密码已修改');
    form.resetFields();
    reload();
  };
  const onSetupTotp = async () => {
    const r = await setupTotp();
    setQr(await QRCode.toDataURL(r.uri, { margin: 1, width: 200 }));
  };
  const onConfirmTotp = async () => {
    await confirmTotp(code);
    message.success('二次验证已开启');
    setQr(null);
    reload();
  };

  if (!me) return null;
  return (
    <Space direction="vertical" size={16} style={{ maxWidth: 520, width: '100%' }}>
      <Card title="修改密码">
        <Form form={form} layout="vertical">
          <Form.Item name="oldPassword" label="原密码" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Form.Item name="newPassword" label="新密码（至少 12 位，含字母、数字、符号）" rules={[{ required: true, min: 12 }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="confirm" label="再输一次" rules={[{ required: true }]}><Input.Password autoComplete="new-password" /></Form.Item>
          <Button type="primary" onClick={onChangePassword}>保存</Button>
        </Form>
      </Card>
      <Card title="二次验证">
        {me.totpEnabled ? (
          <Typography.Text type="success">已开启。登录时需要输入身份验证器上的 6 位数字。</Typography.Text>
        ) : qr ? (
          <Space direction="vertical">
            <Typography.Text>用身份验证器（如「腾讯身份验证器」小程序、Google Authenticator）扫码，然后输入显示的 6 位数字：</Typography.Text>
            <img src={qr} alt="二次验证二维码" width={200} height={200} />
            <Space>
              <Input value={code} onChange={e => setCode(e.target.value)} maxLength={6} style={{ width: 140 }} />
              <Button type="primary" onClick={onConfirmTotp}>确认开启</Button>
            </Space>
          </Space>
        ) : (
          <Button onClick={onSetupTotp} disabled={me.mustChangePwd}>开启二次验证</Button>
        )}
      </Card>
    </Space>
  );
}
