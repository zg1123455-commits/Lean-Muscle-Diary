// 管理员账号、角色、审计日志 —— 后端 AdminAccountController
import { http, query } from './request';
import type { AdminAccount, AdminAccountForm, AuditLog, PageQuery, PageResult, Role, RoleList } from '../types';

export const pageAudits = (q: PageQuery & { action?: string }) => http.get<PageResult<AuditLog>>('/system/audits' + query(q));

export const listAdmins = () => http.get<AdminAccount[]>('/system/admins');
export const createAdmin = (data: AdminAccountForm) => http.post('/system/admins', data);
export const updateAdmin = (id: string, data: AdminAccountForm) => http.put(`/system/admins/${id}`, data);
export const resetAdminPassword = (id: string, password: string) => http.post(`/system/admins/${id}/reset-password`, { password });

export const listRoles = () => http.get<RoleList>('/system/roles');
export const saveRole = (data: Role) => http.put('/system/roles', data);
