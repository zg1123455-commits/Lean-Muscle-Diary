// 登录页：账号 + 密码；开启了二次验证的账号会再要 6 位验证码
import { useState } from 'react';
import { Button, Card, Form, Input, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { login } from '../../api/auth';
import { ApiError, setToken } from '../../api/request';
import { useAuth } from '../../store/AuthContext';

interface LoginForm { username: string; password: string; otp?: string }

export default function LoginPage() {
  const navigate = useNavigate();
  const { reload } = useAuth();
  const [needOtp, setNeedOtp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true);
    try {
      const r = await login(values);
      setToken(r.token);
      await reload();
      navigate('/');
    } catch (e) {
      if (e instanceof ApiError && e.code === 2009) setNeedOtp(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f5f6f7' }}>
      <Card style={{ width: 360 }}>
        <Typography.Title level={4}>健身助手后台</Typography.Title>
        <Form layout="vertical" onFinish={onSubmit} autoComplete="off">
          <Form.Item name="username" label="账号" rules={[{ required: true }]}>
            <Input autoFocus />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          {needOtp && (
            <Form.Item name="otp" label="二次验证码" rules={[{ required: true, len: 6 }]}>
              <Input inputMode="numeric" maxLength={6} autoFocus />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" block loading={submitting}>
            登录
          </Button>
        </Form>
        <Typography.Paragraph type="secondary" style={{ marginTop: 16, fontSize: 12 }}>
          连续 5 次失败将锁定 15 分钟。所有操作都会记录审计日志。
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
