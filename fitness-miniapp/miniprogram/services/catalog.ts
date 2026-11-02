// 资料库：动作库、食物库。后台维护，按版本号下发；本机缓存一份，没网时用缓存（公开内容，没登录也能拉）（新装没缓存时为空，页面按内置常量兜底）
import { publicApi } from './request';

export interface ExerciseInfo {
  code: string; name: string; category: string; aliases: string[];
  primary: string[]; secondary: string[]; equip: string; level: string; big: boolean;
  steps: string[]; tips: string[]; images: string[];
}
export interface Per100 { kcal: number; protein: number; fat: number; carb: number; fiber: number }
export interface FoodInfo { code: string; name: string; category: string; aliases: string[]; per100: Per100; units: { u: string; g: number }[] }
type Kinds = { exercise: ExerciseInfo; food: FoodInfo };
type Kind = keyof Kinds;

const KEY = (k: Kind) => `catalog-${k}`;
const mem: { [K in Kind]?: { ver: string; list: Kinds[K][] } } = {};
const fresh: Partial<Record<Kind, Promise<unknown>>> = {};

/** 本机已有的资料（同步读取，渲染用） */
export function cachedCatalog<K extends Kind>(kind: K): Kinds[K][] {
  if (!mem[kind]) {
    try { const c = wx.getStorageSync(KEY(kind)); mem[kind] = c && Array.isArray(c.list) ? c : { ver: '', list: [] }; } catch (e) { mem[kind] = { ver: '', list: [] }; }
  }
  return (mem[kind] as { list: Kinds[K][] }).list;
}

/** 向后台核对版本，有更新就换掉缓存（每次启动只问一次）；失败时用缓存 */
export function loadCatalog<K extends Kind>(kind: K): Promise<Kinds[K][]> {
  if (!fresh[kind]) {
    cachedCatalog(kind);
    const ver = mem[kind]?.ver || '';
    fresh[kind] = publicApi<{ ver: string; list: Kinds[K][] | null }>('GET', `/api/catalog/${kind}?ver=${encodeURIComponent(ver)}`)
      .then(r => {
        if (r.list) {
          (mem as any)[kind] = { ver: r.ver, list: r.list };
          try { wx.setStorageSync(KEY(kind), mem[kind]); } catch (e) { /* 存储满了，下次再拉 */ }
        }
      })
      .catch(() => { delete fresh[kind]; });
  }
  return (fresh[kind] as Promise<unknown>).then(() => cachedCatalog(kind));
}

/** 按名称或别名找动作 / 食物 */
export function findIn<K extends Kind>(kind: K, name: string): Kinds[K] | null {
  const n = String(name || '').trim();
  return cachedCatalog(kind).find(x => x.name === n) || cachedCatalog(kind).find(x => (x.aliases || []).includes(n)) || null;
}

/** 搜索：名称或别名包含关键字，名称开头匹配的排前面 */
export function searchCatalog<K extends Kind>(kind: K, q: string, category = ''): Kinds[K][] {
  const s = String(q || '').trim();
  const list = cachedCatalog(kind).filter(x => (!category || x.category === category) && (!s || x.name.includes(s) || (x.aliases || []).some(a => a.includes(s))));
  return s ? list.sort((a, b) => Number(!a.name.startsWith(s)) - Number(!b.name.startsWith(s))) : list;
}
