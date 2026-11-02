// 接口数据类型，与后端 vo / dto 一一对应（fitness-server/src/main/java/com/leanmuscle/fitness/vo|dto/admin）
// 所有 ID 都是字符串（后端雪花 ID 超过 JS 数字精度）

/** 统一返回体 */
export interface ApiResult<T> { code: number; msg: string; data: T; traceId?: string }
/** 分页 */
export interface PageResult<T> { total: number; list: T[] }
export interface PageQuery { page: number; size: number }

/** 当前管理员 */
export interface AdminProfile { id: string; username: string; displayName: string; roles: string[]; perms: string[]; totpEnabled: boolean; mustChangePwd: boolean }
export interface LoginResult { token: string; me: AdminProfile }

export interface AiStats { calls: number; failures: number; failureRate: number; tokens: number }
export interface Dashboard { usersTotal: number; usersBanned: number; usersDeleting: number; dau: number; wau: number; ai: AiStats }

/** 用户分析（见后端 AnalyticsVO）；带 Prev 的是上一个相同长度周期的值 */
export interface AnalyticsDay { date: string; dau: number; wau: number; newUsers: number; workout: number; meal: number; body: number; diary: number; ai: number; [k: string]: string | number }
export interface Analytics {
  days: number;
  summary: { usersTotal: number; newUsers: number; newUsersPrev: number; dau: number; dauPrev: number; wau: number; wauPrev: number; mau: number; mauPrev: number; stickiness: number; stickinessPrev: number; participation: number; participationPrev: number; uses: number; usesPrev: number; avgUses: number; avgUsesPrev: number; aiCalls: number; aiFailRate: number };
  daily: AnalyticsDay[];
  features: { key: string; name: string; users: number; pct: number; uses: number; [k: string]: string | number }[];
  frequency: { label: string; users: number; [k: string]: string | number }[];
  retention: { week: string; size: number; weeks: (number | null)[] }[];
  hours: { weekday: number; hour: number; uses: number; [k: string]: number }[];
  funnel: { name: string; users: number }[];
  aiScenes: { scene: string; name: string; calls: number; failures: number; avgMs: number; [k: string]: string | number }[];
  topExercises: { name: string; users: number; sets: number; [k: string]: string | number }[];
  topUsers: { id: string; nickname: string | null; activeDays: number; uses: number; lastDate: string }[];
}

/** 小程序用户：status 0 正常 1 封禁 2 注销冷静期 3 已注销 */
export interface AppUser { id: string; openid: string; nickname: string | null; avatarFileId: string | null; status: number; createdAt: string; lastLoginAt: string | null; deletionRequestedAt: string | null }
export interface UserOverview {
  training: { workouts: number; workouts30d: number; lastDate: string | null; recent: string[] };
  nutrition: { meals30d: number; days30d: number; avgProtein30d: number; recent: string[] };
  body: { days30d: number; latestWeight: number | null; latestDate: string | null; weightChange30d: number | null };
}

export interface AiProvider { id: string; name: string; baseUrl: string; apiKeyMasked: string; defaultModel: string; enabled: boolean; timeoutMs: number; pricePerMTokens: number; remark: string | null }
export interface AiProviderForm { id?: string; name: string; baseUrl: string; apiKey?: string; defaultModel: string; enabled: boolean; timeoutMs: number; pricePerMTokens: number; remark?: string }
export interface AiScene { code: string; name: string; providerId: string | null; model: string | null; temperature: number; maxTokens: number; fallbackProviderId: string | null; vision: boolean; maxInputChars: number; enabled: boolean }
export interface Prompt { id: string; scene: string; version: number; systemPrompt: string; status: 'draft' | 'active' | 'archived'; createdAt: string }
export interface AiCallLog { id: string; userId: string; scene: string; providerId: string; model: string; promptTokens: number; completionTokens: number; latencyMs: number; success: boolean; error: string | null; createdAt: string }

export interface ConfigItem { key: string; value: string; remark: string | null; updatedAt: string }
export interface FeatureFlag { code: string; name: string; enabled: boolean; rolloutPercent: number; whitelist: string[]; remark: string | null }

export interface PrivacyPolicy { version: number; title: string; privacyUrl: string; termsUrl: string; summary: string | null; effectiveAt: string }
export interface PrivacyPolicyForm { title: string; privacyUrl: string; termsUrl: string; summary?: string }
export interface PrivacyConsent { id: string; userId: string; policyVersion: number; scope: string; agreedAt: string; revokedAt: string | null; ip: string | null }

export interface Notice { id: string; title: string; content: string; pinned: boolean; startAt: string; endAt: string | null; enabled: boolean }
export interface Feedback { id: string; userId: string; content: string; contact: string | null; opLog: string[]; appVersion: string | null; status: number; remark: string | null; createdAt: string }
export interface NoticeForm { id?: string; title: string; content: string; pinned: boolean; enabled: boolean; startAt: string | null; endAt: string | null }

/** 资料库（动作库 / 食物库）条目；data 结构见后端 CatalogKind */
export type CatalogKind = 'exercise' | 'food';
export interface CatalogItem { id: string; code: string; name: string; category: string; data: Record<string, any>; enabled: boolean; sort: number; updatedAt: string }
export interface CatalogForm { id?: string; code: string; name: string; category: string; data: Record<string, any>; enabled: boolean; sort: number }

export interface FileMeta { id: string; userId: string; purpose: string; contentType: string; size: number; createdAt: string }

export interface AuditLog { id: string; adminId: string | null; adminName: string | null; action: string; target: string | null; detail: string | null; success: boolean; ip: string | null; traceId: string | null; createdAt: string }
export interface AdminAccount { id: string; username: string; displayName: string | null; roles: string[]; enabled: boolean; totpEnabled: boolean; lastLoginAt: string | null; lastLoginIp: string | null }
export interface AdminAccountForm { username?: string; displayName?: string; roles?: string[]; enabled?: boolean; password?: string }
export interface Role { code: string; name: string; permissions: string[] }
export interface RoleList { roles: Role[]; perms: Record<string, string> }
