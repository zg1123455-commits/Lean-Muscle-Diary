// 数据看板 —— 后端 AdminDashboardController
import { http } from './request';
import type { Dashboard } from '../types';

export const getDashboard = () => http.get<Dashboard>('/dashboard');
