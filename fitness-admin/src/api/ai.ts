// AI 服务商、场景、提示词、调用日志 —— 后端 AdminAiController
import { http, query } from './request';
import type { AiCallLog, AiProvider, AiProviderForm, AiScene, PageQuery, PageResult, Prompt } from '../types';

export const listProviders = () => http.get<AiProvider[]>('/ai/providers');
export const saveProvider = (data: AiProviderForm) => http.post<AiProvider>('/ai/providers', data);
export const testProvider = (id: string) => http.post<string>(`/ai/providers/${id}/test`);

export const listScenes = () => http.get<AiScene[]>('/ai/scenes');
export const saveScene = (data: AiScene) => http.put('/ai/scenes', data);

export const listPrompts = (scene: string) => http.get<Prompt[]>('/ai/prompts' + query({ scene }));
export const createPrompt = (scene: string, systemPrompt: string) => http.post<Prompt>('/ai/prompts', { scene, systemPrompt });
export const publishPrompt = (id: string) => http.post(`/ai/prompts/${id}/publish`);

export const pageCallLogs = (q: PageQuery & { scene?: string; success?: string }) => http.get<PageResult<AiCallLog>>('/ai/logs' + query(q));
