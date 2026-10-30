#!/usr/bin/env python3
"""把 Claude Design 导出的单文件官网（如「薄肌日记 官网.html」）拆成静态文件，放到 deploy/site/：
    python3 -I deploy/site/unbundle.py ~/Downloads/薄肌日记\\ 官网.html
生成 index.html + r/（字体、脚本、图片），内嵌的小程序原型拆到 proto/。
页面内容和导出文件一致，另外做这些后处理（见 polish()）：
  · 首屏换成说明产品是什么、解决什么问题的大标语，加功能标签和扫码按钮；
  · 页脚补备案号和隐私政策、用户协议链接；
  · 照片占位（image-slot）换成 art/ 里的手绘线稿插画（同一套纸张 + 墨线 + 荧光绿配色）；
  · 手机端（宽度 ≤ 760px）单独排版：自然滚动，不加载原型 iframe，功能章节配 shots/ 里的小程序截图（shoot.mjs 生成）。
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
    ('<canvas ref="{{ canvasRef }}"', 'trail'),
    ('<div ref="{{ grainRef }}"', 'grain'),
    ('<div style="position:absolute; left:clamp(20px,5vw,72px); top:0; bottom:0; width:min(52vw, 760px);', 'hero-text'),
    ('<div style="position:absolute; right:clamp(24px,7vw,120px); top:15vh; width:min(26vw, 340px);', 'hero-photo'),
    ('<div style="position:absolute; right:clamp(180px,26vw,440px); top:50vh; width:min(22vw, 280px);', 'hero-note'),
    ('<div style="position:absolute; left:calc(50% + var(--h, 0) * 22vw); top:50%; z-index:3;', 'phone'),
    ('<div style="position:absolute; right:-150px; top:120px;', 'phone-tip'),
    ('<div style="position:relative; justify-self:center; width:min(100%, 480px); padding:36px 36px 40px 64px;', 'ol-book'),
    ('<div style="position:relative; display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 240px), 1fr));', 'wall'),
    ('<span style="font-size:28px; color:var(--color-accent); transform:rotate(-4deg); align-self:flex-start; margin-top:3vh">← 左右动一动鼠标', 'mouse-tip'),
]

# 首屏：一眼看懂是什么、解决什么问题——产品类型、大标语、痛点 + 做法、五个功能、扫码按钮
HERO_KICKER = ('<span style="display:inline-flex; align-self:flex-start; align-items:center; gap:8px; height:30px; padding:0 14px; margin-bottom:3vh; '
               'border:1px solid color-mix(in oklch, var(--color-accent) 45%, transparent); border-radius:15px; font-size:13px; letter-spacing:0.06em; color:var(--color-accent)">'
               '<i class="ph ph-barbell" style="font-size:16px"></i>微信小程序 · 力量训练记录本</span>')
HERO_TEXT = ('不知道今天练什么？记不住上次做了多少？薄肌日记是放在微信里的训练本：按计划练，两下记一组，'
             '进步曲线和 AI 教练告诉你下次该加多少。')
FEATS = [('calendar-check', '每日训练计划'), ('hand-tap', '两下记一组'), ('chart-line-up', '进步曲线'), ('sparkle', 'AI 教练'), ('egg', '蛋白质估算')]
HERO_FEATS = ('<div data-m="hero-feats" style="display:flex; flex-wrap:wrap; gap:8px 10px; margin-top:3vh; max-width:34em">%s</div>' % ''.join(
    '<span style="display:inline-flex; align-items:center; gap:6px; height:32px; padding:0 12px; border:1px solid var(--color-divider); border-radius:16px; '
    'background:color-mix(in oklch, var(--color-surface) 70%%, transparent); font-size:13px; color:var(--color-neutral-200)">'
    '<i class="ph ph-%s" style="font-size:16px; color:var(--color-accent)"></i>%s</span>' % f for f in FEATS))
HERO_CTA = ('<div data-m="hero-cta" style="display:flex; align-items:center; gap:22px; margin-top:3.5vh">'
            '<a href="#download" data-mag="" style="pointer-events:auto; display:inline-flex; align-items:center; gap:8px; height:48px; padding:0 22px; border-radius:24px; '
            'background:var(--color-accent); color:var(--color-bg); font-size:16px; font-weight:500"><i class="ph ph-qr-code" style="font-size:20px"></i>微信扫码使用</a>'
            '<span style="display:flex; align-items:center; gap:8px; font-size:13px; color:var(--color-neutral-400)">'
            '<i class="ph ph-arrow-down" style="font-size:18px; color:var(--color-accent)"></i>往下翻</span></div>')
# 手机端每个功能章节下面放一张小程序真实页面截图（shots/，由 shoot.mjs 从原型截取），电脑端不显示
SHOT = ('<div data-m="shot" style="display:none"><img src="shots/{{ c.num }}.webp" alt="{{ c.title }}" loading="lazy" '
        'width="540" height="1174"></div>')

# 手机端滚动出现的元素（JS 用 IntersectionObserver 加 data-in，CSS 做淡入上移）
REVEAL = ('[data-m="hero-text"] > *, [data-m="hero-photo"], [data-m="hero-note"], [data-chap] > div:first-child, '
          '[data-m="shot"], section h2, [data-enter], [data-pin]')
# 页面逻辑的补丁：手机端不加载 3MB 的原型 iframe、不跑每帧的滚动计算和荧光笔轨迹（手指滑动也会画线、触发蛋白质数字跳动），
# 改成元素进入屏幕时触发一次动画；跨过 760px 时刷新页面切换排版
LOGIC = [
    ('    if (this.frameRef.current) this.frameRef.current.src =',
     "    this.mq = matchMedia('(max-width: 760px)'); this.lite = this.mq.matches;\n"
     "    this.onMq = () => location.reload(); this.mq.addEventListener('change', this.onMq);\n"
     '    if (this.frameRef.current && !this.lite) this.frameRef.current.src ='),
    ('    this.onMove = e => { if (', "    this.onMove = e => { if (e.pointerType !== 'mouse') return; if ("),
    ('    const size = () => { const d', '    const size = () => { if (this.lite) return; const d'),
    ('    const loop = () => {\n', '    const loop = () => {\n      if (this.lite) return;\n'),
    ('    loop();\n  }\n  componentWillUnmount() { cancelAnimationFrame(this.raf);',
     '    loop();\n    if (this.lite) this.reveal(root);\n  }\n'
     '  reveal(root) {\n'
     "    root.setAttribute('data-lite', '');\n"
     '    const show = el => {\n'
     "      el.setAttribute('data-in', '');\n"
     "      if (el.id === 'method') { let s = 0; this.olTimer = setInterval(() => { s += 1; this.setState({ ol: s }); if (s >= 4) clearInterval(this.olTimer); }, 700); }\n"
     "      if (el.hasAttribute('data-protein')) this.countUp(el);\n"
     '    };\n'
     '    this.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); this.io.unobserve(e.target); } }), { rootMargin: \'0px 0px -12% 0px\' });\n'
     "    root.querySelectorAll('REVEAL').forEach(el => this.io.observe(el));\n"
     '  }\n'
     '  countUp(el) {\n'
     "    const xs = el.querySelectorAll('[data-kg],[data-pg]'), t0 = performance.now();\n"
     '    const step = now => { const k = Math.min(1, (now - t0) / 1400), v = Math.round(100 + 30 * (1 - Math.pow(1 - k, 3))); xs.forEach(x => x.textContent = v); if (k < 1) requestAnimationFrame(step); };\n'
     '    requestAnimationFrame(step);\n'
     '  }\n'
     '  componentWillUnmount() { cancelAnimationFrame(this.raf); clearInterval(this.olTimer); if (this.io) this.io.disconnect(); this.mq.removeEventListener(\'change\', this.onMq);'.replace('REVEAL', REVEAL)),
]

# 第 05 章和常见问题按小程序现在的实际做法改写（导出稿里还是早期「只存本地」的说法），和《隐私保护指引》保持一致
CHAP5_OLD = "['05', 'LOCAL', '-1.5deg', '只存在你的手机里', '训练、饮食、体态照片默认存在本地，照片不上传。只在你使用 AI 时发送必要字段。不做广告、排行榜和第三方追踪。', '你的身体数据，是你自己的']"
CHAP5 = ('05', 'DATA', '-1.5deg', '你的数据，你做主',
         '训练、饮食、身体数据和饮食照片加密传输，保存到我们的服务器；体检指标、AI 对话和身体照片只留在你的手机里。随时可以导出数据或注销账号。',
         '不做广告、排行榜和第三方追踪')
FAQ = [
    ('薄肌要练什么特别的动作吗？', '不需要。持续做力量训练，逐步增加重量或次数，吃够蛋白质，按自己偏瘦还是偏胖调整总热量。薄肌日记帮你把这几件事记清楚。'),
    ('数据存在哪里？', '训练、饮食、身体数据保存在手机里，并经加密传输同步到我们的服务器；拍照记餐的饮食照片也会上传，用于识别食物。体检报告读出的指标、AI 对话记录和身体照片只保存在手机里，不上传。'
     '在「我的 → 数据与账号」可以导出 Excel 表格或备份文件，也可以注销账号，注销 7 天后删除服务器上的数据。'),
    ('AI 会看到我的哪些数据？', '只有你使用 AI 功能时，才把这一次需要的内容发给 AI 服务商（DeepSeek）：你输入的文字或选的饮食、体检报告照片，'
     '以及基本资料和相关的训练、饮食、身体数据摘要。不发送微信身份标识、头像和昵称。填了自己的 API Key 时，请求从手机直接发给 DeepSeek，不经过我们的服务器。'),
    ('不用 AI 可以吗？', '可以。在「我的 → 功能开关」里关掉 AI 分析报告、AI 对话和 AI 建议，训练加重等建议会改用本地规则给出；计划、记录和进步曲线都不受影响。'),
    ('没有健身房能用吗？', '可以。引体向上、俯卧撑、臂屈伸等自重动作都能记，进步按多做几次来算；动作和器械可以在计划里按自己的条件改。'),
    ('训练时哪里疼怎么办？', '在「今天」首页点「身体哪里不舒服？」，选部位和程度，相关动作自动暂停，好了在首页取消标记即可；标记剧痛或麻木时，当天训练全部暂停，并提醒你先就医。本产品不做医疗诊断。'),
    ('有广告或排行榜吗？', '没有。不做广告和排行榜，也不接第三方统计和追踪。'),
]


def js_list(rows, indent='      '):
    return (',\n').join(indent + '[' + ', '.join("'%s'" % x for x in r) + ']' for r in rows)


def polish(t):
    # 页脚：备案号、隐私政策、用户协议
    t = swap(t, '<span>© 2026 薄肌日记</span>', (
        '<span>© 2026 薄肌日记　<a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" style="color:inherit">%s</a>'
        '　<a href="/privacy" style="color:inherit">隐私政策</a>　<a href="/terms" style="color:inherit">用户协议</a></span>') % ICP)
    # 首屏文案
    t = swap(t, '''<span style="font-family:'Long Cang', cursive; font-size:clamp(22px,2vw,30px); color:var(--color-accent); transform:rotate(-3deg); transform-origin:left; margin-bottom:2vh">第 1 页 · 10 月 29 日</span>''', HERO_KICKER)
    t = swap(t, 'font-size:clamp(60px, min(9.5vw, 17vh), 168px)', 'font-size:clamp(56px, min(8vw, 15vh), 144px)')
    t = swap(t, '<span style="display:block">别凭感觉，</span>', '<span style="display:block">记下每一组，</span>')
    t = swap(t, 'display:inline-block">记下来。', 'display:inline-block">练出薄肌。')
    t = swap(t, '>这才是重点</span>', '>别凭感觉，记下来</span>')
    t = swap(t, '>薄肌日记是一本放在微信里的训练本。按计划练，两下记一组，下一次比这一次多一点。有一定肌肉量、体脂又降下来的样子，就是这么一页一页记出来的。</p>',
             '>%s</p>' % HERO_TEXT)
    t = swap(t, '<div style="display:flex; align-items:center; gap:10px; margin-top:3vh; font-size:13px; color:var(--color-neutral-400)"><i class="ph ph-arrow-down" style="font-size:18px; color:var(--color-accent)"></i>往下翻</div>',
             HERO_FEATS + '\n        ' + HERO_CTA)
    # 照片占位 → 手绘插画。首屏一张；照片墙三张在同一个循环里，按 ph.a1–a3 只显示自己那张
    t = swap(t, SLOT % ('hero-gym', '放一张健身房的照片'), '<div style="%s">%s</div>' % (PAPER, art('hero')))
    t = swap(t, SLOT % ('{{ ph.id }}', '{{ ph.ph }}'), ''.join(
        '<div style="display:{{ ph.a%d }}; %s">%s</div>' % (i + 1, PAPER, art(n)) for i, n in enumerate(['week', 'reps', 'meal'])))
    for i, n in enumerate(['wall-1', 'wall-2', 'wall-3']):
        show = ', '.join("a%d: '%s'" % (k + 1, 'block' if k == i else 'none') for k in range(3))
        t = swap(t, "{ id: '%s', " % n, "{ id: '%s', %s, " % (n, show))
    t = swap(t, '>换成你自己的照片</span>', '>训练本里的几页</span>')
    t = swap(t, CHAP5_OLD, js_list([CHAP5]).strip())
    a = t.index('    const faqData = [\n'); b = t.index('\n    ];', a)
    t = t[:a] + '    const faqData = [\n' + js_list(FAQ) + t[b:]
    for start, mark in MARKS:
        tag = start[:start.index(' ')]
        t = swap(t, start, start.replace(tag + ' ', '%s data-m="%s" ' % (tag, mark), 1))
    # 章节卡片的倾斜角放进变量，手机端改位置时还能沿用；卡片后面接手机端截图
    t = swap(t, '<div data-chap="" style="', '<div data-chap="" style="--rot:{{ c.rot }}; ')
    t = swap(t, '— {{ c.note }}</div>\n          </div>\n', '— {{ c.note }}</div>\n          </div>\n          %s\n' % SHOT)
    for old, new in LOGIC:
        t = swap(t, old, new)
    return t


# --p 注册成数字属性，手机端才能用 transition 把它从 0 过渡到 1（沿用电脑端按滚动进度做的入场效果）
BASE_CSS = """@property --p { syntax: '<number>'; inherits: true; initial-value: 1; }
"""

# 手机端（≤ 760px）：不再钉住滚动（原来一屏要滑好几下、快速滑会一下跳两章），全部改成自然往下排；
# 首屏文字在上、插画和便签并排在下；功能章节 = 卡片 + 小程序截图；元素进入屏幕时淡入上移一次
MOBILE_CSS = """@media (max-width: 760px) {
  [data-m="trail"], [data-m="grain"], [data-m="phone"], [data-m="mouse-tip"] { display: none !important; }

  header { padding: 12px 16px !important; gap: 12px !important; }
  header a span { white-space: nowrap; }
  header nav a:not([data-mag]) { display: none !important; }
  header nav a[data-mag] { height: 34px !important; padding: 0 14px !important; font-size: 13px; }

  #stage, [data-pin] { height: auto !important; }
  #stage > div { position: relative !important; height: auto !important; overflow: visible !important; display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; padding: 0 16px 24px; }
  [data-m="hero-text"] { position: relative !important; left: auto !important; top: auto !important; bottom: auto !important; width: auto !important; grid-column: 1 / -1;
    padding-top: 92px !important; transform: none !important; opacity: 1 !important; }
  [data-m="hero-text"] h1 { font-size: clamp(40px, 14.2vw, 64px) !important; line-height: 1.08 !important; }
  [data-m="hero-text"] h1 + div { margin: 8px 0 0 22vw !important; }
  [data-m="hero-text"] h1 + div span { font-size: 22px !important; }
  [data-m="hero-text"] p { margin-top: 16px !important; font-size: 15px !important; line-height: 1.75 !important; }
  [data-m="hero-feats"] { margin-top: 18px !important; }
  [data-m="hero-cta"] { margin-top: 24px !important; }
  [data-m="hero-photo"], [data-m="hero-note"] { position: relative !important; right: auto !important; top: auto !important; width: auto !important; grid-row: 2; align-self: start; }
  [data-m="hero-photo"] { grid-column: 2; margin-top: 40px; padding: 7px 7px 30px !important; }
  [data-m="hero-photo"] > span { font-size: 15px !important; left: 10px !important; bottom: 6px !important; }
  [data-m="hero-photo"] > div:first-child { width: 64px !important; height: 20px !important; top: -10px !important; }
  [data-m="hero-note"] { grid-column: 1; margin-top: 64px; padding: 10px 10px 12px !important; font-size: 14px !important; line-height: 22px !important;
    background-color: var(--color-neutral-100) !important; background-image: repeating-linear-gradient(transparent 0 21px, color-mix(in oklch, var(--color-neutral-500) 40%, transparent) 21px 22px) !important; }

  [data-chap] { position: relative !important; left: auto !important; top: auto !important; width: auto !important; grid-column: 1 / -1; margin-top: 72px;
    opacity: 1 !important; transform: none !important; pointer-events: auto !important; }
  [data-chap] > div:first-child { z-index: 2; transform: rotate(var(--rot, 0deg)); padding: 18px 18px 16px !important;
    background-image: repeating-linear-gradient(transparent 0 25px, color-mix(in oklch, var(--color-neutral-600) 26%, transparent) 25px 26px) !important; }
  [data-chap] > div:first-child > div:nth-child(2) > span:first-child { font-size: 44px !important; }
  [data-chap] > div:first-child > div:nth-child(3) { margin-top: 6px !important; font-size: 30px !important; }
  [data-chap] p { display: none; }
  [data-chap] > div:first-child > div:last-child { margin-top: 8px !important; font-size: 21px !important; }
  [data-m="shot"] { display: block !important; position: relative; z-index: 1; width: 58%; margin: -20px 6% 0 auto; transform: rotate(calc(var(--rot, 0deg) * -1.5)); }
  [data-chap]:nth-child(odd) [data-m="shot"] { margin: -20px auto 0 6%; }
  [data-m="shot"] img { display: block; width: 100%; height: auto; border-radius: 28px; box-shadow: var(--shadow-lg); outline: 1px solid var(--color-divider); }

  [data-pin] > div { position: relative !important; height: auto !important; overflow: visible !important; padding: 96px 20px 72px !important; }
  [data-pin]:not(#method) p { font-size: 27px !important; line-height: 1.45 !important; }
  #method > div { grid-template-columns: 1fr !important; gap: 24px !important; padding-top: 48px !important; }
  #method > div > div:first-child { gap: 12px !important; }
  #method h2 { font-size: 34px !important; }
  #method p { font-size: 14px !important; line-height: 1.7 !important; }
  #method > div > div:first-child > span:last-child { font-size: 24px !important; }
  [data-m="ol-book"] { width: 100% !important; padding: 18px 16px 20px 46px !important;
    background-image: linear-gradient(90deg, transparent 32px, color-mix(in oklch, oklch(0.65 0.2 25) 50%, transparent) 32px 33px, transparent 33px), repeating-linear-gradient(transparent 0 35px, color-mix(in oklch, var(--color-neutral-500) 40%, transparent) 35px 36px) !important; }
  [data-m="ol-book"] > div { font-size: 22px !important; line-height: 36px !important; gap: 10px !important; }
  [data-m="ol-book"] > div > span:first-child { width: 48px !important; }
  [data-m="ol-book"] > div > span:last-child { font-size: 18px !important; }
  [data-m="ol-book"] > div:first-child { width: 60px !important; height: 20px !important; top: -10px !important; }

  section[data-enter], #faq { padding-top: 72px !important; padding-bottom: 72px !important; }
  section[data-enter] > div:first-child { margin-bottom: 36px !important; }
  [data-m="wall"] { grid-template-columns: 1fr 1fr !important; gap: 28px 16px !important; }
  [data-m="wall"] > div { margin-top: 0 !important; padding: 7px 7px 34px !important; }
  [data-m="wall"] > div:last-child { grid-column: 1 / -1; justify-self: center; width: 56%; }
  [data-m="wall"] > div > span { font-size: 15px !important; left: 10px !important; bottom: 8px !important; }
  [data-protein] { min-height: 0 !important; gap: 20px !important; }
  [data-protein] h2 { font-size: 30px !important; }
  [data-protein] > div:nth-of-type(1) { gap: 4px 14px !important; }
  [data-protein] > div:nth-of-type(1) > span:nth-child(1), [data-protein] > div:nth-of-type(1) > span:nth-child(3) { font-size: 80px !important; }
  [data-protein] > div:nth-of-type(1) > span:nth-child(2) { font-size: 48px !important; }
  #faq > div:last-child { grid-column: auto !important; }
  section[data-enter] [data-tilt] { min-height: 0 !important; gap: 8px !important; padding: 24px 20px 20px !important; }
  section[data-enter] [data-tilt] > div:nth-of-type(2) > span:first-child { font-size: 64px !important; }
  section[data-enter] [data-tilt] > div:nth-of-type(3) > div { height: 34px !important; font-size: 14px !important; }
  #download { min-height: 0 !important; gap: 40px !important; }
  #download > div:last-child { width: 44% !important; }
  footer > span:first-child { display: flex; flex-wrap: wrap; gap: 6px 14px; }

  [data-lite] :is(%(reveal)s):not([data-enter], [data-pin]) { opacity: 0; translate: 0 36px;
    transition: opacity .7s ease var(--d, 0s), translate .9s cubic-bezier(.2, .7, .2, 1) var(--d, 0s); }
  [data-lite] :is(%(reveal)s)[data-in]:not([data-enter], [data-pin]) { opacity: 1; translate: none; }
  [data-m="hero-text"] > :nth-child(2) { --d: .08s; }
  [data-m="hero-text"] > :nth-child(3) { --d: .2s; }
  [data-m="hero-text"] > :nth-child(4) { --d: .28s; }
  [data-m="hero-text"] > :nth-child(5) { --d: .36s; }
  [data-m="hero-text"] > :nth-child(6) { --d: .44s; }
  [data-m="hero-note"] { --d: .5s; }
  [data-m="hero-photo"] { --d: .62s; }
  [data-m="shot"] { --d: .15s; }
  [data-lite] [data-m="shot"]:not([data-in]) { translate: 0 80px; }
  [data-lite] :is([data-enter], [data-pin]):not([data-in]) { --p: 0; }
  [data-lite] :is([data-enter], [data-pin]) { transition: --p 1.4s cubic-bezier(.2, .7, .2, 1); }
  [data-lite] [data-pin]:not(#method) { transition: --p 2.8s linear; }
}
@media (max-width: 760px) and (prefers-reduced-motion: reduce) {
  [data-lite] * { transition: none !important; }
  [data-lite] :is(%(reveal)s) { opacity: 1 !important; translate: none !important; --p: 1 !important; }
}
""".replace('%(reveal)s', REVEAL)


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
        head += '\n<style>\n%s%s</style>' % (BASE_CSS, MOBILE_CSS)
    m = re.search(r'<head[^>]*>', template)
    template = template[:m.end()] + '\n' + head + template[m.end():]
    (out / 'index.html').write_text(template, encoding='utf-8')
    print('%s: index.html + %d 个资源' % (out, len(paths)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    unbundle(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), pathlib.Path(__file__).resolve().parent, True)
