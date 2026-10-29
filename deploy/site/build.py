#!/usr/bin/env python3
"""官网静态页生成：index.html（首页）、privacy.html（隐私政策）、terms.html（用户协议）。
隐私政策正文来自 docs/隐私保护指引-补充文档.txt（和小程序后台上传的补充文档同一份），改了那份文档后重新执行：
    python3 deploy/site/build.py
备案号、联系邮箱在下面改。"""
import html, pathlib, re

ICP = '苏ICP备2026079083号'
EMAIL = ''  # 联系邮箱（隐私政策、用户协议里的联系方式），留空时显示「通过小程序联系」
NAME = '薄肌日记Lab'
UPDATED = '2026-10-29'

ROOT = pathlib.Path(__file__).resolve().parent
DOC = ROOT.parent.parent / 'docs' / '隐私保护指引-补充文档.txt'

TERMS = [
    ('服务内容', '薄肌日记提供训练记录、饮食记录、身体数据记录和 AI 建议。部分功能需要登录和联网。'),
    ('账号', '使用微信登录。请勿出借、转让账号，或用于违法违规用途；违规时我们可以限制或停止服务。'),
    ('AI 建议', 'AI 内容由模型自动生成，可能出错，仅供参考，不构成医疗、营养或康复建议。有伤病、慢性病或在孕期，请先咨询医生。'),
    ('训练安全', '请量力而行。训练中出现胸痛、呼吸困难、头晕或剧痛，立即停止并就医。'),
    ('用户内容', '你记录的数据和上传的照片归你所有；你授权我们为提供服务而存储和处理这些内容。请勿上传违法或他人隐私信息。'),
    ('免费额度与变更', '内置 AI 每天有免费次数。服务内容和本协议可能调整，重大变更会在小程序内提示并重新征得同意。'),
    ('注销与终止', '你可以随时在「我的 → 数据与账号」注销账号，7 天冷静期后删除全部云端数据。'),
    ('未成年人', '未满 14 周岁的用户，请在监护人同意并陪同下使用。'),
]

CSS = """
:root{--bg:#0d1013;--surface:#171b1f;--text:#e9e9ed;--muted:#a6abb1;--dim:#8e9398;--accent:#aef512;--accent2:#d0fd95;--line:rgba(233,233,237,.14)}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.75 -apple-system,"PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif}
a{color:var(--accent2);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header{display:flex;align-items:center;gap:12px;padding:20px 0}
header img{width:36px;height:36px;border-radius:9px}header b{font-size:17px;font-weight:600}
header nav{margin-left:auto;display:flex;gap:18px;font-size:14px}header nav a{color:var(--muted)}
h1{font-size:30px;line-height:1.3;margin:28px 0 8px;letter-spacing:-.01em}
h2{font-size:19px;margin:36px 0 10px}h3{font-size:16px;margin:22px 0 6px}
p,li{color:#cfd3e5}.meta{color:var(--dim);font-size:13px}
ul{padding-left:1.2em;margin:6px 0}
.hero{padding:56px 0 24px;text-align:center}.hero img{width:96px;height:96px;border-radius:24px}
.hero h1{font-size:34px;margin-top:20px}.hero p{color:var(--muted);margin:8px auto 0;max-width:520px}
.cta{display:inline-block;margin-top:28px;padding:12px 26px;border-radius:12px;background:var(--accent);color:#121909;font-weight:600}
.cta:hover{text-decoration:none;opacity:.9}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:40px 0}
.card{background:var(--surface);border-radius:14px;padding:18px;box-shadow:inset 0 0 0 1px var(--line)}
.card b{display:block;font-size:16px;margin-bottom:4px}.card span{color:var(--muted);font-size:14px;line-height:1.6}
.note{background:var(--surface);border-radius:12px;padding:14px 16px;font-size:14px;color:var(--muted);margin:20px 0}
footer{margin-top:56px;padding:24px 0 40px;border-top:1px solid var(--line);font-size:13px;color:var(--dim);display:flex;flex-wrap:wrap;gap:8px 18px}
footer a{color:var(--dim)}
"""

def page(title, body, desc):
    contact = f'<a href="mailto:{EMAIL}">{EMAIL}</a>' if EMAIL else '小程序内「我的 → 数据与账号」'
    return f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{html.escape(desc)}"><link rel="icon" href="/logo.png">
<style>{CSS}</style></head><body><div class="wrap">
<header><a href="/"><img src="/logo.png" alt=""></a><b>{NAME}</b>
<nav><a href="/privacy.html">隐私政策</a><a href="/terms.html">用户协议</a></nav></header>
{body.replace('{{CONTACT}}', contact)}
<footer><span>© 2026 {NAME}</span><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">{ICP}</a>
<a href="/privacy.html">隐私政策</a><a href="/terms.html">用户协议</a><span>联系：{contact}</span></footer>
</div></body></html>
"""

def privacy_body():
    lines = DOC.read_text(encoding='utf-8').splitlines()
    out, in_ul = [], False
    def close():
        nonlocal in_ul
        if in_ul: out.append('</ul>'); in_ul = False
    for raw in lines[1:]:
        t = raw.strip()
        if not t or t.startswith('本文是'): close(); continue
        e = html.escape(t)
        if re.match(r'^[一二三四五六七八九十]+、', t): close(); out.append(f'<h2>{e}</h2>')
        elif re.match(r'^\d+\. ', t): close(); out.append(f'<h3>{e}</h3>')
        elif t.startswith(('- ', '· ')):
            if not in_ul: out.append('<ul>'); in_ul = True
            out.append(f'<li>{html.escape(t[2:])}</li>')
        else: close(); out.append(f'<p>{e}</p>')
    close()
    body = '\n'.join(out).replace('请通过隐私保护指引中的联系方式联系开发者', '请通过 {{CONTACT}} 联系开发者')
    return f'<h1>隐私政策</h1><p class="meta">更新日期：{UPDATED} · 生效日期：{UPDATED}</p>\n' \
           f'<div class="note">本政策适用于「{NAME}」微信小程序。你也可以在小程序右上角「···」→「设置」→ 查看《小程序隐私保护指引》。</div>\n{body}'

def terms_body():
    items = '\n'.join(f'<h3>{i}. {html.escape(t)}</h3><p>{html.escape(d)}</p>' for i, (t, d) in enumerate(TERMS, 1))
    return f'<h1>用户协议</h1><p class="meta">更新日期：{UPDATED} · 生效日期：{UPDATED}</p>\n' \
           f'<div class="note">使用「{NAME}」小程序前，请阅读本协议和《<a href="/privacy.html">隐私政策</a>》。登录即表示你同意。</div>\n{items}\n' \
           '<h3>联系我们</h3><p>对本协议有疑问，请通过 {{CONTACT}} 联系我们。</p>'

INDEX = f"""<section class="hero"><img src="/logo.png" alt="{NAME}"><h1>练得明白，吃得清楚</h1>
<p>记训练、拍饭菜、看进步。AI 只根据你自己的记录，给出下一次练多重、今天还差多少蛋白质。</p>
<span class="cta">微信搜索「{NAME}」</span></section>
<div class="grid">
<div class="card"><b>训练记录</b><span>按计划录入每组，加重建议按器械真实档位：杠铃 +2.5 kg、哑铃换下一对。</span></div>
<div class="card"><b>拍照记餐</b><span>拍一张饭菜照片，自动估算热量和蛋白质；也可以按住说一句。</span></div>
<div class="card"><b>看得见的进步</b><span>动作曲线、个人纪录、体重和围度变化、身体照片对比。</span></div>
<div class="card"><b>AI 分析</b><span>按你选的时间段汇总训练、饮食和身体数据，给出下周建议。</span></div>
</div>
<div class="note">AI 建议仅供参考，不能代替医生或持证教练。身体有不适时请先就医。</div>"""

(ROOT / 'index.html').write_text(page(NAME, INDEX, '薄肌日记Lab：训练记录、拍照记餐、进步曲线和 AI 分析的微信小程序。'), encoding='utf-8')
(ROOT / 'privacy.html').write_text(page(f'隐私政策 · {NAME}', privacy_body(), f'{NAME}隐私政策'), encoding='utf-8')
(ROOT / 'terms.html').write_text(page(f'用户协议 · {NAME}', terms_body(), f'{NAME}用户协议'), encoding='utf-8')
print('已生成 index.html privacy.html terms.html')
