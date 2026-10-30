#!/usr/bin/env python3
"""把 Claude Design 导出的单文件官网（如「薄肌日记 官网.html」）拆成静态文件，放到 deploy/site/：
    python3 -I deploy/site/unbundle.py ~/Downloads/薄肌日记\\ 官网.html
生成 index.html + r/（字体、脚本、图片），内嵌的小程序原型拆到 proto/。
页面内容和导出文件一致，另外做三处后处理（见 polish()）：
  · 页脚补备案号和隐私政策、用户协议链接；
  · 照片占位（image-slot）换成 art/ 里的手绘线稿插画（同一套纸张 + 墨线 + 荧光绿配色）；
  · 加手机端排版（宽度 ≤ 760px 时生效，电脑端不变）。
不再依赖 unpkg、Google Fonts 等境外地址。导出文件更新后重新执行即可（会先清空 r/ 和 proto/）。"""
import base64, gzip, json, pathlib, re, shutil, sys, zlib

HERE = pathlib.Path(__file__).resolve().parent

ICP = '苏ICP备2026079083号'
TITLE = '薄肌日记 · 别凭感觉，记下来'
DESC = '薄肌日记是一本放在微信里的训练本。按计划练，两下记一组，下一次比这一次多一点。'
EXT = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg',
       'text/html': 'html', 'text/javascript': 'js', 'application/javascript': 'js', 'text/css': 'css',
       'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf', 'font/otf': 'otf'}


def swap(text, old, new):
    """导出结构变了就直接报错，避免悄悄漏改"""
    if text.count(old) != 1:
        sys.exit('导出文件结构变了，找不到（或不止一处）：%s…\n请对照新导出文件改 unbundle.py 的 polish()' % old[:60])
    return text.replace(old, new)


def art(name):
    return (HERE / 'art' / (name + '.svg')).read_text(encoding='utf-8').strip()


SLOT = '<x-import component-from-global-scope="image-slot" id="%s" placeholder="%s" hint-size="100%%,100%%" style="display:block; width:100%%; height:100%%"></x-import>'
# 插画底纹：和卡片同色的纸，加一层很淡的点阵，像本子内页
PAPER = 'width:100%; height:100%; background-color:var(--color-neutral-100); background-image:radial-gradient(color-mix(in oklch, var(--color-neutral-500) 30%, transparent) 1px, transparent 1.2px); background-size:18px 18px'
# 需要在手机端重新排版的元素：加 data-m 标记，供 MOBILE_CSS 选中（导出里都是行内样式，没有 class）
MARKS = [
    ('<div style="position:absolute; left:clamp(20px,5vw,72px); top:0; bottom:0; width:min(52vw, 760px);', 'hero-text'),
    ('<div style="position:absolute; right:clamp(24px,7vw,120px); top:15vh; width:min(26vw, 340px);', 'hero-photo'),
    ('<div style="position:absolute; right:clamp(180px,26vw,440px); top:50vh; width:min(22vw, 280px);', 'hero-note'),
    ('<div style="position:absolute; left:calc(50% + var(--h, 0) * 22vw); top:50%; z-index:3;', 'phone'),
    ('<div style="position:absolute; right:-150px; top:120px;', 'phone-tip'),
    ('<div style="position:relative; justify-self:center; width:min(100%, 480px); padding:36px 36px 40px 64px;', 'ol-book'),
]


def polish(t):
    # 页脚：备案号、隐私政策、用户协议
    t = swap(t, '<span>© 2026 薄肌日记</span>', (
        '<span>© 2026 薄肌日记　<a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" style="color:inherit">%s</a>'
        '　<a href="/privacy" style="color:inherit">隐私政策</a>　<a href="/terms" style="color:inherit">用户协议</a></span>') % ICP)
    # 照片占位 → 手绘插画。首屏一张；照片墙三张在同一个循环里，按 ph.a1–a3 只显示自己那张
    t = swap(t, SLOT % ('hero-gym', '放一张健身房的照片'), '<div style="%s">%s</div>' % (PAPER, art('hero')))
    t = swap(t, SLOT % ('{{ ph.id }}', '{{ ph.ph }}'), ''.join(
        '<div style="display:{{ ph.a%d }}; %s">%s</div>' % (i + 1, PAPER, art(n)) for i, n in enumerate(['week', 'reps', 'meal'])))
    for i, n in enumerate(['wall-1', 'wall-2', 'wall-3']):
        show = ', '.join("a%d: '%s'" % (k + 1, 'block' if k == i else 'none') for k in range(3))
        t = swap(t, "{ id: '%s', " % n, "{ id: '%s', %s, " % (n, show))
    t = swap(t, '>换成你自己的照片</span>', '>训练本里的几页</span>')
    for start, mark in MARKS:
        t = swap(t, start, start.replace('<div ', '<div data-m="%s" ' % mark, 1))
    # 章节卡片的倾斜角放进变量，手机端改位置时还能沿用
    t = swap(t, '<div data-chap="" style="', '<div data-chap="" style="--rot:{{ c.rot }}; ')
    return t


# 手机端（≤ 760px）排版：首屏文字在上、照片和便签缩小放下方；章节卡片在上、手机原型缩小放下方；
# 「下一次」改成上下排；导航只留扫码按钮；常见问题不再撑出两列
MOBILE_CSS = """@media (max-width: 760px) {
  header { padding: 12px 16px !important; gap: 12px !important; }
  header a span { white-space: nowrap; }
  header nav a:not([data-mag]) { display: none !important; }
  header nav a[data-mag] { height: 34px !important; padding: 0 14px !important; font-size: 13px; }

  [data-m="hero-text"] { left: 20px !important; right: 20px !important; width: auto !important; justify-content: flex-start !important; padding-top: 84px !important; }
  [data-m="hero-text"] h1 { font-size: clamp(44px, 14vw, 64px) !important; }
  [data-m="hero-text"] h1 + div { margin-left: 40vw !important; }
  [data-m="hero-text"] p { margin-top: 2vh !important; font-size: 15px !important; line-height: 1.7 !important; }
  [data-m="hero-text"] > div:last-child { margin-top: 1.5vh !important; }
  [data-m="hero-photo"] { top: auto !important; bottom: 4vh; right: 16px !important; width: min(40vw, 24vh) !important; padding: 7px 7px 30px !important;
    transform: translate(calc(var(--h, 0) * 90vw), calc(var(--h, 0) * -30vh)) rotate(calc(4deg + var(--h, 0) * 30deg)) !important; }
  [data-m="hero-photo"] > span { font-size: 15px !important; left: 10px !important; bottom: 6px !important; }
  [data-m="hero-photo"] > div:first-child { width: 64px !important; height: 20px !important; top: -10px !important; }
  [data-m="hero-note"] { top: auto !important; bottom: 7vh; right: auto !important; left: 18px; width: min(56vw, 230px) !important; padding: 12px 12px 14px !important; font-size: 16px !important; line-height: 24px !important;
    background-image: repeating-linear-gradient(transparent 0 23px, color-mix(in oklch, var(--color-neutral-500) 40%, transparent) 23px 24px) !important; }

  [data-chap] { left: 16px !important; right: 16px; width: auto !important; top: 76px !important;
    transform: translate(calc(var(--x, 0) * -16vw), calc((1 - var(--e, 0)) * 18vh - var(--x, 0) * 8vh)) rotate(calc(var(--rot, 0deg) + (1 - var(--e, 0)) * 6deg - var(--x, 0) * 6deg)) !important; }
  [data-chap] > div { padding: 18px 18px 16px !important; background-image: repeating-linear-gradient(transparent 0 25px, color-mix(in oklch, var(--color-neutral-600) 26%, transparent) 25px 26px) !important; }
  [data-chap] > div > div:nth-child(2) > span:first-child { font-size: 44px !important; }
  [data-chap] > div > div:nth-child(3) { margin-top: 6px !important; font-size: 26px !important; }
  [data-chap] p { margin-top: 8px !important; font-size: 14px !important; line-height: 26px !important; }
  [data-chap] > div > div:last-child { margin-top: 6px !important; font-size: 20px !important; }
  [data-m="phone"] { left: 50% !important; top: auto !important; bottom: 2vh; transform-origin: 50% 100%;
    transform: translateX(-50%) translateY(calc((1 - var(--h, 0)) * 92vh)) scale(0.4) !important; }
  [data-m="phone-tip"] { display: none !important; }

  #method > div { grid-template-columns: 1fr !important; align-content: center; gap: 18px !important; padding-top: 64px !important; }
  #method > div > div:first-child { gap: 10px !important; }
  #method h2 { font-size: 34px !important; }
  #method p { font-size: 14px !important; line-height: 1.65 !important; }
  #method > div > div:first-child > span:last-child { font-size: 24px !important; }
  [data-m="ol-book"] { width: 100% !important; padding: 18px 16px 20px 46px !important;
    background-image: linear-gradient(90deg, transparent 32px, color-mix(in oklch, oklch(0.65 0.2 25) 50%, transparent) 32px 33px, transparent 33px), repeating-linear-gradient(transparent 0 35px, color-mix(in oklch, var(--color-neutral-500) 40%, transparent) 35px 36px) !important; }
  [data-m="ol-book"] > div { font-size: 22px !important; line-height: 36px !important; gap: 10px !important; }
  [data-m="ol-book"] > div > span:first-child { width: 48px !important; }
  [data-m="ol-book"] > div > span:last-child { font-size: 18px !important; }
  [data-m="ol-book"] > div:first-child { width: 60px !important; height: 20px !important; top: -10px !important; }

  #faq > div:last-child { grid-column: auto !important; }
}
@media (max-width: 760px) and (max-height: 700px) {
  [data-m="phone"] { transform: translateX(-50%) translateY(calc((1 - var(--h, 0)) * 92vh)) scale(0.34) !important; }
  [data-m="hero-photo"] { width: 20vh !important; bottom: 3vh; }
  [data-m="hero-note"] { bottom: 5vh; width: min(52vw, 210px) !important; padding: 8px 10px 10px !important; font-size: 14px !important; line-height: 21px !important;
    background-image: repeating-linear-gradient(transparent 0 20px, color-mix(in oklch, var(--color-neutral-500) 40%, transparent) 20px 21px) !important; }
}
"""


def block(text, kind):
    m = re.search(r'<script type="__bundler/%s"[^>]*>(.*?)</script>' % kind, text, re.S)
    return m.group(1) if m else ''


def unbundle(text, out, top):
    manifest = json.loads(block(text, 'manifest'))
    template = json.loads(block(text, 'template'))
    ext_res = json.loads(block(text, 'ext_resources') or '[]')
    ext_id = {e['uuid']: e['id'] for e in ext_res}
    for d in ('r', 'proto'):
        shutil.rmtree(out / d, ignore_errors=True)
    (out / 'r').mkdir(parents=True)
    paths = {}
    for uuid, v in manifest.items():
        data = base64.b64decode(v['data'])
        if v.get('compressed'):
            try:
                data = gzip.decompress(data)
            except OSError:
                data = zlib.decompress(data, -15)
        if v['mime'] == 'text/html' and b'__bundler/manifest' in data:
            name = ext_id.get(uuid, uuid)  # 内嵌页面（iframe）本身也是一个导出包，递归拆
            unbundle(data.decode('utf-8'), out / name, False)
            paths[uuid] = name + '/'
            continue
        p = 'r/%s.%s' % (uuid, EXT.get(v['mime'], 'bin'))
        (out / p).write_bytes(data)
        paths[uuid] = p
    for uuid, p in paths.items():
        template = template.replace(uuid, p)
    template = re.sub(r'\s+(integrity|crossorigin)="[^"]*"', '', template)
    res = {ext_id[u]: paths[u] for u in ext_id if u in paths}
    (out / 'r' / 'res.js').write_text('window.__resources = %s;\n' % json.dumps(res, ensure_ascii=False), encoding='utf-8')
    head = '<script src="r/res.js"></script>'
    if top:
        head = ('<title>%s</title>\n<meta name="description" content="%s">\n<link rel="icon" href="/logo.png">\n' % (TITLE, DESC)) + head
        template = polish(template)
        head += '\n<style>\n%s</style>' % MOBILE_CSS
    m = re.search(r'<head[^>]*>', template)
    template = template[:m.end()] + '\n' + head + template[m.end():]
    (out / 'index.html').write_text(template, encoding='utf-8')
    print('%s: index.html + %d 个资源' % (out, len(paths)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    unbundle(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), pathlib.Path(__file__).resolve().parent, True)
