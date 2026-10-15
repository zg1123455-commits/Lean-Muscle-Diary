// 后台主框架：左侧菜单 + 顶栏（账号下拉）+ 内容区
import { Alert, Dropdown, Layout, Menu } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { logout } from '../api/auth';
import { setToken } from '../api/request';
import { useAuth } from '../store/AuthContext';
import type { MenuRoute } from '../router';

export default function BasicLayout({ menus }: { menus: MenuRoute[] }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { me, reload } = useAuth();

  const onLogout = () =>
    logout().finally(() => {
      setToken(null);
      reload().then(() => navigate('/login'));
    });

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider width={210} theme="light" breakpoint="lg" collapsedWidth={0}>
        <div style={{ padding: '18px 20px', fontWeight: 600, fontSize: 16 }}>健身助手后台</div>
        <Menu
          mode="inline"
          selectedKeys={['/' + location.pathname.split('/')[1]]}
          items={menus.map(({ path, label, icon }) => ({ key: path, label, icon }))}
          onClick={e => navigate(e.key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header style={{ background: '#fff', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', padding: '0 24px' }}>
          <Dropdown
            menu={{
              items: [{ key: 'account', label: '账号安全' }, { key: 'logout', label: '退出登录' }],
              onClick: e => (e.key === 'logout' ? onLogout() : navigate('/account'))
            }}
          >
            <a>
              {me?.displayName || me?.username}
              {me?.totpEnabled ? '' : ' · 未开二次验证'}
            </a>
          </Dropdown>
        </Layout.Header>
        <Layout.Content style={{ margin: 24 }}>
          {me?.mustChangePwd && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="首次登录请先修改密码，修改后才能使用其他功能" />}
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
