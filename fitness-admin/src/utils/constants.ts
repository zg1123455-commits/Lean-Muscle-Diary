// 页面共用的常量

/** 小程序用户状态：文字 + 标签颜色 */
export const USER_STATUS: Record<number, { label: string; color: string }> = {
  0: { label: '正常', color: 'green' },
  1: { label: '封禁', color: 'red' },
  2: { label: '注销冷静期', color: 'orange' },
  3: { label: '已注销', color: 'default' }
};

/** 只支持 DeepSeek：deepseek-flash 文字和图片都能处理（默认），deepseek-v4-pro 更强、更慢更贵 */
export const AI_MODELS = [
  { value: 'deepseek-flash', label: 'deepseek-flash（DeepSeek V4.1 Flash，默认，支持图片）' },
  { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro（DeepSeek V4 Pro）' }
];

export const FILE_PURPOSES = [
  { value: 'avatar', label: '头像' },
  { value: 'ai', label: 'AI 识图' },
  { value: 'health', label: '体检报告' }
];

export const PROMPT_STATUS: Record<string, { label: string; color: string }> = {
  active: { label: '生效中', color: 'green' },
  draft: { label: '草稿', color: 'blue' },
  archived: { label: '已归档', color: 'default' }
};

/** 用户 ID 输入校验（雪花 ID，最多 19 位数字） */
export const isUserId = (s: string) => /^\d{1,19}$/.test(s);
