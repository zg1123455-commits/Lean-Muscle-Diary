// 手机本地文件：存记录和上传队列。没登录时这是唯一一份数据，而 wx.setStorage 单个键最多 1MB，记久了会写不进去，所以放用户目录的文件里（上限 200MB）。
// 先写临时文件再改名，写到一半被杀掉也不会损坏旧数据。删除小程序时微信会一起清掉。
const path = (name: string) => `${wx.env.USER_DATA_PATH}/${name}.json`;
let warned = false;

/** 读文件；还没有文件时读旧版本存在 storage 里的数据（下次写入时迁移） */
export function readLocal<T>(name: string, oldKey: string): T | null {
  try { return JSON.parse(wx.getFileSystemManager().readFileSync(path(name), 'utf8') as string) as T; } catch (e) { /* 还没有文件 */ }
  try { return (wx.getStorageSync(oldKey) as T) || null; } catch (e) { return null; }
}

/** 写文件，成功后删掉旧 storage 里的那份；写不进去提示一次（通常是手机空间满了） */
export function writeLocal(name: string, oldKey: string, data: unknown): boolean {
  const fs = wx.getFileSystemManager(), file = path(name), tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
    fs.renameSync(tmp, file);
    try { wx.removeStorageSync(oldKey); } catch (e) { /* 下次再删 */ }
    return true;
  } catch (e) {
    console.error('本地记录写入失败', name, e);
    if (!warned) { warned = true; wx.showToast({ title: '手机空间不足，记录没存上', icon: 'none', duration: 3000 }); }
    return false;
  }
}
