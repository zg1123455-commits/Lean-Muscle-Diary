// 隐私协议、同意记录 —— 后端 AdminPrivacyController
import { http, query } from './request';
import type { PageQuery, PageResult, PrivacyConsent, PrivacyPolicy, PrivacyPolicyForm } from '../types';

export const listPolicies = () => http.get<PrivacyPolicy[]>('/privacy/policies');
export const publishPolicy = (data: PrivacyPolicyForm) => http.post('/privacy/policies', data);
export const pageConsents = (q: PageQuery & { userId?: string }) => http.get<PageResult<PrivacyConsent>>('/privacy/consents' + query(q));
