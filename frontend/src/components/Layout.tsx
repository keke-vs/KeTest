import React, { useMemo } from 'react';
import { Layout as AntLayout, Menu, Button, theme, Typography } from 'antd';
import {
  ProjectOutlined,
  BarChartOutlined,
  RobotOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';

const { Header, Sider, Content } = AntLayout;
const { Text } = Typography;

type SectionConfig = {
  key: string;
  name: string;
  subtitle: string;
  color: string;
  icon: React.ReactNode;
};

const sections: SectionConfig[] = [
  { key: '/projects', name: '项目管理', subtitle: '管理你的测试项目', color: '#6366f1', icon: <ProjectOutlined /> },
  { key: '/test-runs', name: '测试报告', subtitle: '查看执行结果与趋势', color: '#fa8c16', icon: <BarChartOutlined /> },
  { key: '/ai-generator', name: 'AI 生成', subtitle: 'AI 自动生成测试用例', color: '#8b5cf6', icon: <RobotOutlined /> },
];

const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = theme.useToken();

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const menuItems = sections.map((s) => ({
    key: s.key,
    icon: <span style={{ fontSize: 18 }}>{s.icon}</span>,
    label: <span style={{ fontSize: 15 }}>{s.name}</span>,
  }));

  const currentSection = useMemo(() => {
    const path = location.pathname;
    for (const s of sections) {
      if (path.startsWith(s.key)) return s;
    }
    // Check for detail pages
    if (path.match(/^\/projects\/\d+$/)) return sections[0];
    return sections[0];
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider
        breakpoint="lg"
        collapsedWidth={60}
        width={200}
        style={{
          background: 'linear-gradient(180deg, #fafafa 0%, #f0f2f5 100%)',
          borderRight: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        {/* Logo */}
        <div
          style={{
            height: 64,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            margin: '0 16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 6,
                background: `linear-gradient(135deg, ${token.colorPrimary}, #1677ff)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              K
            </div>
            <Text strong style={{ fontSize: 18, color: token.colorPrimary }}>
              KeTest
            </Text>
          </div>
          <Text
            style={{
              fontSize: 10,
              color: token.colorTextQuaternary,
              marginTop: 2,
              letterSpacing: 2,
              fontStyle: 'italic',
            }}
          >
            用代码守护品质
          </Text>
        </div>

        {/* Menu */}
        <div style={{ padding: '8px 12px' }}>
          <Text
            style={{
              fontSize: 11,
              color: token.colorTextQuaternary,
              textTransform: 'uppercase',
              letterSpacing: 1,
              padding: '8px 12px 4px',
              display: 'block',
            }}
          >
            导航
          </Text>
          <Menu
            mode="inline"
            selectedKeys={[currentSection.key]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            style={{
              background: 'transparent',
              borderInlineEnd: 'none',
            }}
          />
        </div>

        {/* Bottom user info */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '12px 16px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ fontSize: 13, color: token.colorTextSecondary }}>
            {user.username || '用户'}
          </Text>
          <Button type="text" size="small" icon={<LogoutOutlined />} onClick={handleLogout} />
        </div>
      </Sider>
      <AntLayout>
        <Header
          style={{
            background: token.colorBgContainer,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            height: 64,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: 500, color: token.colorText }}>
            自动化测试平台
          </Text>
        </Header>

        {/* Section Indicator Bar */}
        <div
          style={{
            height: 44,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: token.colorBgElevated,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          {/* Colored accent bar */}
          <div
            style={{
              width: 4,
              height: 20,
              borderRadius: 2,
              background: `linear-gradient(180deg, ${currentSection.color}, ${currentSection.color}88)`,
              flexShrink: 0,
            }}
          />
          {/* Section icon */}
          <span style={{ fontSize: 16, color: currentSection.color }}>
            {currentSection.icon}
          </span>
          {/* Section name */}
          <Text strong style={{ fontSize: 15, color: token.colorText }}>
            {currentSection.name}
          </Text>
          {/* Dot separator */}
          <span style={{ color: token.colorTextQuaternary, fontSize: 4 }}>●</span>
          {/* Subtitle */}
          <Text style={{ fontSize: 13, color: token.colorTextTertiary }}>
            {currentSection.subtitle}
          </Text>
          {/* Right side: breadcrumb-like path */}
          <div style={{ flex: 1 }} />
          <Text style={{ fontSize: 12, color: token.colorTextQuaternary, fontFamily: 'monospace' }}>
            {currentSection.key}
          </Text>
        </div>

        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
};

export default AppLayout;
