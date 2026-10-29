#!/usr/bin/env python3
"""把 Claude Design 导出的单文件官网（如「薄肌日记 官网.html」）拆成静态文件，放到 deploy/site/：
    python3 -I deploy/site/unbundle.py ~/Downloads/薄肌日记\\ 官网.html
生成 index.html + r/（字体、脚本、图片），内嵌的小程序原型拆到 proto/。
页面内容和导出文件一致，只在页脚补备案号和隐私政策、用户协议链接；不再依赖 unpkg、Google Fonts 等境外地址。
导出文件更新后重新执行即可（会先清空 r/ 和 proto/）。"""
import base64, gzip, json, pathlib, re, shutil, sys, zlib

ICP = '苏ICP备2026079083号'
TITLE = '薄肌日记 · 别凭感觉，记下来'
DESC = '薄肌日记是一本放在微信里的训练本。按计划练，两下记一组，下一次比这一次多一点。'
EXT = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg',
       'text/html': 'html', 'text/javascript': 'js', 'application/javascript': 'js', 'text/css': 'css',
       'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf', 'font/otf': 'otf'}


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
        foot = '<span>© 2026 薄肌日记</span>'
        if foot not in template:
            sys.exit('页脚结构变了，找不到「%s」，请改 unbundle.py 里补备案号的位置' % foot)
        template = template.replace(foot, (
            '<span>© 2026 薄肌日记　<a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" style="color:inherit">%s</a>'
            '　<a href="/privacy" style="color:inherit">隐私政策</a>　<a href="/terms" style="color:inherit">用户协议</a></span>') % ICP)
    m = re.search(r'<head[^>]*>', template)
    template = template[:m.end()] + '\n' + head + template[m.end():]
    (out / 'index.html').write_text(template, encoding='utf-8')
    print('%s: index.html + %d 个资源' % (out, len(paths)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    unbundle(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), pathlib.Path(__file__).resolve().parent, True)
