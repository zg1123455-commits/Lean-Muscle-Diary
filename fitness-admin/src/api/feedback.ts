// 意见反馈 —— 后端 AdminFeedbackController
import { http, query } from './request';
import type { Feedback, PageQuery, PageResult } from '../types';

export const pageFeedback = (q: PageQuery & { status?: number }) => http.get<PageResult<Feedback>>('/feedback' + query(q));
export const handleFeedback = (id: string, done: boolean, remark?: string) => http.post(`/feedback/${id}/handle`, { done, remark });
