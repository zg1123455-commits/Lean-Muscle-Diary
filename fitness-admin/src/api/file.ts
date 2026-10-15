// 用户上传的文件 —— 后端 AdminFileController
import { http, query } from './request';
import type { FileMeta, PageQuery, PageResult } from '../types';

export const pageFiles = (q: PageQuery & { purpose?: string; userId?: string }) => http.get<PageResult<FileMeta>>('/files' + query(q));
export const getFileUrl = (id: string) => http.get<string>(`/files/${id}/url`);
export const deleteFile = (id: string) => http.delete(`/files/${id}`);
