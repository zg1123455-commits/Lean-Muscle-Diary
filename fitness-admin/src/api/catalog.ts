// 资料库（动作库、食物库）—— 后端 AdminCatalogController
import { http, query } from './request';
import type { CatalogForm, CatalogItem, CatalogKind, PageResult } from '../types';

export const pageCatalog = (kind: CatalogKind, q: { q?: string; category?: string; page: number; size: number }) =>
  http.get<PageResult<CatalogItem>>(`/catalog/${kind}` + query(q));
export const saveCatalog = (kind: CatalogKind, data: CatalogForm) => http.post<CatalogItem>(`/catalog/${kind}`, data);
export const importCatalog = (kind: CatalogKind, list: CatalogForm[]) => http.post<{ added: number; updated: number }>(`/catalog/${kind}/import`, list);
export const deleteCatalog = (kind: CatalogKind, id: string) => http.delete(`/catalog/${kind}/${id}`);
