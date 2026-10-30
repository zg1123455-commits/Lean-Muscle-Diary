// 路由与菜单：菜单按权限点显示（后端同样按权限点拦截，前端隐藏只是体验）
import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Spin } from 'antd';
import {
  AuditOutlined, CoffeeOutlined, DashboardOutlined, FireOutlined, MessageOutlined, FileOutlined, FlagOutlined, NotificationOutlined, RobotOutlined, SafetyOutlined, SettingOutlined, TeamOutlined, UserOutlined
} from '@ant-design/icons';
import BasicLayout from '../layouts/BasicLayout';
import { useAuth } from '../store/AuthContext';
import { getToken } from '../api/request';
import LoginPage from '../pages/login';
import DashboardPage from '../pages/dashboard';
import UserPage from '../pages/user';
import AiPage from '../pages/ai';
import ConfigPage from '../pages/config';
import FlagPage from '../pages/flag';
import PrivacyPage from '../pages/privacy';
import NoticePage from '../pages/notice';
import FeedbackPage from '../pages/feedback';
import CatalogPage from '../pages/catalog';
import FilePage from '../pages/file';
import AuditPage from '../pages/audit';
import AdminPage from '../pages/admin';
import AccountPage from '../pages/account';

export interface MenuRoute {
  path: string;
  label: string;
  icon: ReactNode;
  /** 需要的权限点（与后端 AdminPermission 一致） */
  perm: string;
  element: ReactNode;
}

export const MENU_ROUTES: MenuRoute[] = [
  { path: '/dashboard', label: '数据看板', icon: <DashboardOutlined />, perm: 'dashboard:read', element: <DashboardPage /> },
  { path: '/users', label: '用户管理', icon: <UserOutlined />, perm: 'user:read', element: <UserPage /> },
  { path: '/ai', label: 'AI 服务配置', icon: <RobotOutlined />, perm: 'ai:read', element: <AiPage /> },
  { path: '/configs', label: '系统参数与边界值', icon: <SettingOutlined />, perm: 'config:read', element: <ConfigPage /> },
  { path: '/flags', label: '功能开关', icon: <FlagOutlined />, perm: 'config:read', element: <FlagPage /> },
  { path: '/privacy', label: '隐私与协议', icon: <SafetyOutlined />, perm: 'privacy:read', element: <PrivacyPage /> },
  { path: '/notices', label: '通知公告', icon: <NotificationOutlined />, perm: 'notice:write', element: <NoticePage /> },
  { path: '/exercises', label: '动作库', icon: <FireOutlined />, perm: 'catalog:write', element: <CatalogPage key="exercise" kind="exercise" /> },
  { path: '/foods', label: '食物库', icon: <CoffeeOutlined />, perm: 'catalog:write', element: <CatalogPage key="food" kind="food" /> },
  { path: '/feedback', label: '意见反馈', icon: <MessageOutlined />, perm: 'feedback:write', element: <FeedbackPage /> },
  { path: '/files', label: '文件管理', icon: <FileOutlined />, perm: 'file:read', element: <FilePage /> },
  { path: '/audits', label: '审计日志', icon: <AuditOutlined />, perm: 'audit:read', element: <AuditPage /> },
  { path: '/admins', label: '管理员与角色', icon: <TeamOutlined />, perm: 'admin:write', element: <AdminPage /> }
];

export default function AppRouter() {
  const { me, loading } = useAuth();

  if (!getToken()) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (loading || !me) return <Spin style={{ marginTop: 200, width: '100%' }} />;

  const allowed = MENU_ROUTES.filter(r => me.perms.includes(r.perm));
  const home = me.mustChangePwd ? '/account' : allowed[0]?.path ?? '/account';
  return (
    <Routes>
      <Route path="/login" element={<Navigate to={home} replace />} />
      <Route element={<BasicLayout menus={allowed} />}>
        {/* 首次登录必须先改密码：其他页面都跳到账号安全 */}
        {!me.mustChangePwd && allowed.map(r => <Route key={r.path} path={r.path + '/*'} element={r.element} />)}
        <Route path="/account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  );
}
