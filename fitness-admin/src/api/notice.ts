// 公告 —— 后端 AdminNoticeController
import { http, query } from './request';
import type { Notice, NoticeForm, PageQuery, PageResult } from '../types';

export const pageNotices = (q: PageQuery) => http.get<PageResult<Notice>>('/notices' + query(q));
export const saveNotice = (data: NoticeForm) => http.post<Notice>('/notices', data);
export const deleteNotice = (id: string) => http.delete(`/notices/${id}`);
