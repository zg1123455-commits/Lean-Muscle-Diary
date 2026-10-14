import { useState } from 'react';
import { Card, Form, Input, Button, Typography } from 'antd';
import { post, setToken, ApiError } from '../api/client';

export default function Login({ onDone }: { onDone: () => void }) {
  const [needOtp, setNeedOtp] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (v: { username: string; password: string; otp?: string }) => {
    setBusy(true);
    try {
      const r = await post<{ token: string }>('/auth/login', v);
      setToken(r.token);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 2009) setNeedOtp(true);
    } finally { setBusy(false); }
  };
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f5f6f7' }}>
      <Card style={{ width: 360 }}>
        <Typography.Title level={4}>健身助手后台</Typography.Title>
        <Form layout="vertical" onFinish={submit} autoComplete="off">
          <Form.Item name="username" label="账号" rules={[{ required: true }]}><Input autoFocus /></Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}><Input.Password /></Form.Item>
          {needOtp && <Form.Item name="otp" label="二次验证码" rules={[{ required: true, len: 6 }]}><Input inputMode="numeric" maxLength={6} /></Form.Item>}
          <Button type="primary" htmlType="submit" block loading={busy}>登录</Button>
        </Form>
        <Typography.Paragraph type="secondary" style={{ marginTop: 16, fontSize: 12 }}>连续 5 次失败将锁定 15 分钟。所有操作都会记录审计日志。</Typography.Paragraph>
      </Card>
    </div>
  );
}
