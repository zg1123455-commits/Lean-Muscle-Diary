// 设计令牌的颜色值（和 styles/tokens.wxss 一致）。在脚本里拼样式、给图标上色时用；WXSS 里直接用 var(--color-…)
export const C = {
  bg: '#0d1013',
  surface: '#171b1f',
  text: '#e9e9ed',
  accent: '#aef512',
  accent100: '#e9fed3',
  accent200: '#d0fd95',
  accent300: '#bcf861',
  accent500: '#aef512',
  accent600: '#90cf00',
  accent700: '#4d7002',
  accent800: '#314510',
  accent900: '#1f2b0f',
  onAccent: '#121909',
  divider: 'rgba(233,233,237,0.16)',
  n100: '#f3f5fe',
  n200: '#e4e7f5',
  n300: '#cfd3e5',
  n400: '#a6abb1',
  n500: '#8e9398',
  n600: '#75798c',
  n700: '#595d6c',
  n800: '#3f424d',
  n900: '#292b31'
};

/** 主色叠加透明度：accentAlpha(14) = 14% 的荧光绿 */
export const accentAlpha = (pct: number) => `rgba(174,245,18,${pct / 100})`;
/** 文字色叠加透明度 */
export const textAlpha = (pct: number) => `rgba(233,233,237,${pct / 100})`;

/** 选中 / 未选中的芯片配色（边框、文字、背景） */
export const chipColors = (on: boolean, offFg: string = C.n300) => ({
  bd: on ? C.accent : C.divider,
  fg: on ? C.accent200 : offFg,
  bg: on ? accentAlpha(14) : 'transparent'
});
