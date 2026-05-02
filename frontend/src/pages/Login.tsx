import React from 'react';
import { Form, Input, Button, Card, message, Tabs, Typography } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, CodeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../api';

const { Text, Title } = Typography;

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(false);

  const handleLogin = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await authAPI.login(values.username, values.password);
      // Save token FIRST so me() can authenticate
      localStorage.setItem('token', res.data.access_token);
      const userRes = await authAPI.me();
      localStorage.setItem('user', JSON.stringify(userRes.data));
      message.success('登录成功');
      navigate('/projects', { replace: true });
    } catch {
      message.error('登录失败，请检查用户名和密码');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (values: {
    username: string; email: string; password: string;
  }) => {
    setLoading(true);
    try {
      await authAPI.register(values.username, values.email, values.password);
      message.success('注册成功，请登录');
    } catch {
      message.error('注册失败，可能用户名或邮箱已存在');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        background: 'linear-gradient(135deg, #f0f4ff 0%, #e8ecf8 40%, #f5f0ff 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* 装饰性背景圆 - 柔和 */}
      <div
        style={{
          position: 'absolute',
          top: -120,
          right: -80,
          width: 500,
          height: 500,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,102,241,0.10) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -100,
          left: -60,
          width: 400,
          height: 400,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(168,85,247,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0 40px',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* 品牌区 */}
        <div style={{ marginBottom: 40, textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 20,
              boxShadow: '0 8px 32px rgba(99,102,241,0.25)',
            }}
          >
            <span style={{ color: '#fff', fontSize: 24, fontWeight: 700 }}>K</span>
          </div>
          <Title level={2} style={{ color: '#1a1a2e', margin: 0, marginBottom: 8 }}>
            KeTest
          </Title>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <CodeOutlined style={{ fontSize: 14, color: '#8b8fa3' }} />
            <Text
              style={{
                color: '#8b8fa3',
                fontSize: 14,
                fontStyle: 'italic',
                letterSpacing: 2,
              }}
            >
              用代码守护品质
            </Text>
          </div>
        </div>

        {/* 登录卡片 - 磨砂玻璃 */}
        <Card
          style={{
            width: 420,
            borderRadius: 16,
            boxShadow: '0 8px 32px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)',
            border: '1px solid rgba(255,255,255,0.8)',
            background: 'rgba(255,255,255,0.65)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
          styles={{ body: { padding: 32 } }}
        >
          <Tabs
            centered
            items={[
              {
                key: 'login',
                label: <span style={{ color: '#1a1a2e' }}>登录</span>,
                children: (
                  <Form onFinish={handleLogin} autoComplete="off" size="large">
                    <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
                      <Input
                        prefix={<UserOutlined style={{ color: '#b0b4c4' }} />}
                        placeholder="用户名"
                        style={{
                          background: 'rgba(255,255,255,0.8)',
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: 10,
                          height: 44,
                        }}
                      />
                    </Form.Item>
                    <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
                      <Input.Password
                        prefix={<LockOutlined style={{ color: '#b0b4c4' }} />}
                        placeholder="密码"
                        style={{
                          background: 'rgba(255,255,255,0.8)',
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: 10,
                          height: 44,
                        }}
                      />
                    </Form.Item>
                    <Button
                      type="primary"
                      htmlType="submit"
                      block
                      size="large"
                      loading={loading}
                      style={{
                        height: 44,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                        border: 'none',
                        fontSize: 16,
                        boxShadow: '0 4px 16px rgba(99,102,241,0.25)',
                      }}
                    >
                      登录
                    </Button>
                  </Form>
                ),
              },
              {
                key: 'register',
                label: <span style={{ color: '#1a1a2e' }}>注册</span>,
                children: (
                  <Form onFinish={handleRegister} autoComplete="off" size="large">
                    <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
                      <Input
                        prefix={<UserOutlined style={{ color: '#b0b4c4' }} />}
                        placeholder="用户名"
                        style={{
                          background: 'rgba(255,255,255,0.8)',
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: 10,
                          height: 44,
                        }}
                      />
                    </Form.Item>
                    <Form.Item name="email" rules={[{ required: true, type: 'email', message: '请输入有效邮箱' }]}>
                      <Input
                        prefix={<MailOutlined style={{ color: '#b0b4c4' }} />}
                        placeholder="邮箱"
                        style={{
                          background: 'rgba(255,255,255,0.8)',
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: 10,
                          height: 44,
                        }}
                      />
                    </Form.Item>
                    <Form.Item name="password" rules={[{ required: true, min: 6, message: '密码至少6位' }]}>
                      <Input.Password
                        prefix={<LockOutlined style={{ color: '#b0b4c4' }} />}
                        placeholder="密码"
                        style={{
                          background: 'rgba(255,255,255,0.8)',
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: 10,
                          height: 44,
                        }}
                      />
                    </Form.Item>
                    <Button
                      type="primary"
                      htmlType="submit"
                      block
                      size="large"
                      loading={loading}
                      style={{
                        height: 44,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                        border: 'none',
                        fontSize: 16,
                        boxShadow: '0 4px 16px rgba(99,102,241,0.25)',
                      }}
                    >
                      注册
                    </Button>
                  </Form>
                ),
              },
            ]}
          />
        </Card>

        {/* 底部版权 */}
        <Text
          style={{
            marginTop: 32,
            color: '#b0b4c4',
            fontSize: 12,
            letterSpacing: 1,
          }}
        >
          KeTest v0.1.0 · 自动化测试平台
        </Text>
      </div>
    </div>
  );
};

export default Login;
