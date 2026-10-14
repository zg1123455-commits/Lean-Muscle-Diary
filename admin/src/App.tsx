import { useEffect, useState } from 'react';
import { Layout, Menu, Dropdown, Spin, Result, Button } from 'antd';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { DashboardOutlined, UserOutlined, RobotOutlined, SettingOutlined, FlagOutlined, SafetyOutlined, NotificationOutlined, FileOutlined, AuditOutlined, TeamOutlined } from '@ant-design/icons';
import { get, post, setToken, getToken, Me } from './api/client';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import Ai from './pages/Ai';
import Configs from './pages/Configs';
import Flags from './pages/Flags';
import Privacy from './pages/Privacy';
import Notices from './pages/Notices';
import Files from './pages/Files';
import Audits from './pages/Audits';
import Admins from './pages/Admins';
import Account from './pages/Account';

// 菜单按权限点显示；后端同样按权限点拦截，前端隐藏只是体验
const MENU = [
  { key: '/dashboard', label: '数据看板', icon: <DashboardOutlined />, perm: 'dashboard:read', el: <Dashboard /> },
  { key: '/users', label: '用户管理', icon: <UserOutlined />, perm: 'user:read', el: <Users /> },
  { key: '/ai', label: 'AI 服务配置', icon: <RobotOutlined />, perm: 'ai:read', el: <Ai /> },
  { key: '/configs', label: '系统参数与边界值', icon: <SettingOutlined />, perm: 'config:read', el: <Configs /> },
  { key: '/flags', label: '功能开关', icon: <FlagOutlined />, perm: 'config:read', el: <Flags /> },
  { key: '/privacy', label: '隐私与协议', icon: <SafetyOutlined />, perm: 'privacy:read', el: <Privacy /> },
  { key: '/notices', label: '通知公告', icon: <NotificationOutlined />, perm: 'notice:write', el: <Notices /> },
  { key: '/files', label: '文件管理', icon: <FileOutlined />, perm: 'file:read', el: <Files /> },
  { key: '/audits', label: '审计日志', icon: <AuditOutlined />, perm: 'audit:read', el: <Audits /> },
  { key: '/admins', label: '管理员与角色', icon: <TeamOutlined />, perm: 'admin:write', el: <Admins /> }
];

export default function App() {
  const nav = useNavigate(), loc = useLocation();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  const load = () => get<Me>('/auth/me').then(setMe).finally(() => setLoading(false));
  useEffect(() => { if (getToken()) load(); }, []);

  if (loc.pathname === '/login' || !getToken()) return <Routes><Route path="*" element={<Login onDone={() => { setLoading(true); load().then(() => nav('/')); }} />} /></Routes>;
  if (loading || !me) return <Spin style={{ marginTop: 200, width: '100%' }} />;

  const items = MENU.filter(m => me.perms.includes(m.perm));
  const logout = () => post('/auth/logout').finally(() => { setToken(null); nav('/login'); });
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider width={210} theme="light" breakpoint="lg" collapsedWidth={0}>
        <div style={{ padding: '18px 20px', fontWeight: 600, fontSize: 16 }}>健身助手后台</div>
        <Menu mode="inline" selectedKeys={['/' + loc.pathname.split('/')[1]]} items={items.map(({ key, label, icon }) => ({ key, label, icon }))} onClick={e => nav(e.key)} />
      </Layout.Sider>
      <Layout>
        <Layout.Header style={{ background: '#fff', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', padding: '0 24px' }}>
          <Dropdown menu={{ items: [{ key: 'account', label: '账号安全' }, { key: 'logout', label: '退出登录' }], onClick: e => (e.key === 'logout' ? logout() : nav('/account')) }}>
            <a>{me.displayName || me.username}{me.totpEnabled ? '' : ' · 未开二次验证'}</a>
          </Dropdown>
        </Layout.Header>
        <Layout.Content style={{ margin: 24 }}>
          {me.mustChangePwd && loc.pathname !== '/account' ? (
            <Result status="warning" title="首次登录请先修改密码" extra={<Button type="primary" onClick={() => nav('/account')}>去修改</Button>} />
          ) : (
            <Routes>
              {items.map(m => <Route key={m.key} path={m.key + '/*'} element={m.el} />)}
              <Route path="/account" element={<Account me={me} onChange={load} />} />
              <Route path="*" element={<Navigate to={items[0] ? items[0].key : '/account'} replace />} />
            </Routes>
          )}
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
