// 小程序用户 —— 后端 AdminUserController
import { http, query } from './request';
import type { AppUser, PageQuery, PageResult, UserOverview } from '../types';

export const pageUsers = (q: PageQuery & { keyword?: string; status?: number }) => http.get<PageResult<AppUser>>('/users' + query(q));
export const getUserOverview = (id: string) => http.get<UserOverview>(`/users/${id}/overview`);
export const banUser = (id: string) => http.post(`/users/${id}/ban`);
export const unbanUser = (id: string) => http.post(`/users/${id}/unban`);
