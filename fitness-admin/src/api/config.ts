// 系统参数、功能开关 —— 后端 AdminConfigController、AdminFeatureFlagController
import { http } from './request';
import type { ConfigItem, FeatureFlag } from '../types';

export const listConfigs = () => http.get<ConfigItem[]>('/configs');
export const updateConfig = (key: string, value: string, remark?: string | null) => http.put(`/configs/${encodeURIComponent(key)}`, { value, remark });

export const listFlags = () => http.get<FeatureFlag[]>('/flags');
export const saveFlag = (flag: FeatureFlag) => http.put('/flags', flag);
