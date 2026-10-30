// 官网手机端功能章节用的小程序截图：用无头 Chrome 打开 proto/（原型），按章节跳到对应页面，截出手机屏幕。
// 先在 deploy/site 起本地服务（python3 -m http.server 8766），再执行：
//   node deploy/site/shoot.mjs <输出目录>
//   for i in 1 2 3 4 5; do cwebp -q 82 -resize 540 0 <输出目录>/0$i.png -o deploy/site/shots/0$i.webp; done
// JUMPS 与官网页面逻辑里的 JUMPS 一致（第几章对应原型里哪个按钮）
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const OUT = process.argv[2];
const JUMPS = [['今日首页'], ['训练录入'], ['历史与进步曲线'], ['AI 对话', 'AI 分析报告'], ['首次隐私授权', '功能开关', '个人资料与目标']];
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9333', '--user-data-dir=' + OUT + '/../chrome-prof', '--window-size=760,1000', 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(2000);
const list = await (await fetch('http://127.0.0.1:9333/json')).json();
const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const wait = {};
ws.onmessage = e => { const m = JSON.parse(e.data); if (wait[m.id]) { wait[m.id](m); delete wait[m.id]; } };
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;
await cmd('Emulation.setDeviceMetricsOverride', { width: 760, height: 1000, deviceScaleFactor: 2, mobile: false });
await cmd('Page.navigate', { url: 'http://localhost:8766/proto/' });
await sleep(6000);
for (let i = 0; i < JUMPS.length; i++) {
  const ok = await js(`(() => { const bs=[...document.querySelectorAll('button')]; for (const l of ${JSON.stringify(JUMPS[i])}) { const b=bs.find(x=>x.textContent.trim()===l); if (b) { b.click(); return l; } } return null; })()`);
  await sleep(1500);
  const r = await js(`(() => { const d=[...document.querySelectorAll('div')].find(x=>x.style.borderRadius==='48px'); const b=d.getBoundingClientRect(); return {x:b.left,y:b.top,width:b.width,height:b.height}; })()`);
  const shot = await cmd('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 1 } });
  writeFileSync(`${OUT}/0${i + 1}.png`, Buffer.from(shot.result.data, 'base64'));
  console.log(i + 1, ok, JSON.stringify(r));
}
ws.close(); chrome.kill();
