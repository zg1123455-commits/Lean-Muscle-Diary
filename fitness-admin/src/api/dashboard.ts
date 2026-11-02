// 数据看板 —— 后端 AdminDashboardController
import { http } from './request';
import type { Analytics, Dashboard } from '../types';

export const getDashboard = () => http.get<Dashboard>('/dashboard');
export const getAnalytics = (days: number) => http.get<Analytics>(`/dashboard/analytics?days=${days}`);
