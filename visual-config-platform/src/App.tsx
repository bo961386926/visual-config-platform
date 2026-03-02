import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Layout, Menu, Button, Avatar, Dropdown } from 'antd';
import { UserOutlined, LogoutOutlined, SettingOutlined } from '@ant-design/icons';
import { useAuthStore } from './stores/authStore';

const { Header, Sider, Content } = Layout;

const App: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const userMenu = {
    items: [
      {
        key: 'profile',
        icon: <UserOutlined />,
        label: '个人资料',
      },
      {
        key: 'settings',
        icon: <SettingOutlined />,
        label: '设置',
      },
      {
        type: 'divider',
      },
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: '退出登录',
        onClick: handleLogout,
      },
    ],
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        width={200}
        style={{ background: '#1a1a2e', borderRight: '1px solid #333' }}
        breakpoint="lg"
        collapsedWidth={0}
      >
        <div style={{ padding: '16px', textAlign: 'center', borderBottom: '1px solid #333' }}>
          <div style={{ fontSize: 24, marginBottom: 4 }}>🔷</div>
          <div style={{ color: '#fff', fontWeight: 'bold' }}>VisualForge</div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          defaultSelectedKeys={['dashboard']}
          style={{ background: '#1a1a2e', borderRight: 0 }}
          items={[
            {
              key: 'dashboard',
              label: '项目列表',
              onClick: () => navigate('/'),
            },
            {
              key: 'templates',
              label: '模板库',
              onClick: () => navigate('/templates'),
            },
            {
              key: 'data-sources',
              label: '数据源',
              onClick: () => navigate('/data-sources'),
            },
            {
              key: 'publish',
              label: '发布管理',
              onClick: () => navigate('/publish'),
            },
          ]}
        />
      </Sider>
      
      <Layout>
        <Header style={{ 
          background: '#1a1a2e', 
          borderBottom: '1px solid #333',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end'
        }}>
          <Dropdown menu={userMenu} placement="bottomRight">
            <Button type="text" style={{ color: '#fff' }}>
              <Avatar size="small" icon={<UserOutlined />} />
              <span style={{ marginLeft: 8 }}>{user?.username || '用户'}</span>
            </Button>
          </Dropdown>
        </Header>
        
        <Content style={{ background: '#0d0d1a' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default App;
