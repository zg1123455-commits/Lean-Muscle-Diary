// 登录、当前账号、改密码、二次验证 —— 后端 AdminAuthController
import { http } from './request';
import type { AdminProfile, LoginResult } from '../types';

export const login = (data: { username: string; password: string; otp?: string }) => http.post<LoginResult>('/auth/login', data);
export const logout = () => http.post('/auth/logout');
export const getProfile = () => http.get<AdminProfile>('/auth/me');
export const changePassword = (oldPassword: string, newPassword: string) => http.post('/auth/password', { oldPassword, newPassword });
export const setupTotp = () => http.post<{ uri: string }>('/auth/totp/setup');
export const confirmTotp = (code: string) => http.post('/auth/totp/confirm', { code });
