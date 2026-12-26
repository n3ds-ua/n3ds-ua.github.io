"""Збирає сайт із games.json, guides.json, featured_games.json і featured_guides.json.
На GitHub запускається сам (.github/workflows/build.yml). Вручну: pip install pillow && python tools/build.py"""
import json, re, html, colorsys, unicodedata, hashlib, datetime, sys
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT/'img'
SITE = 'https://n3ds-ua.github.io/'
TG, YT = 'https://telegram.me/n3ds_ua', 'https://www.youtube.com/channel/UCB2HD-D1ifo41o_scpBsBiA'
E = lambda s: html.escape(s, quote=True)
J = lambda n: json.loads((ROOT/n).read_text('utf-8-sig'))
games, fgames, guides, fguides = J('games.json'), J('featured_games.json'), J('guides.json'), J('featured_guides.json')
N, G = len(games), len(guides)

def pl(n, one, few, many):
    if n % 10 == 1 and n % 100 != 11: return one
    return few if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14) else many

# ---------- картинки: перетворюємо лише нові або змінені ----------
CACHE = ROOT/'tools'/'cache.json'
cache = json.loads(CACHE.read_text('utf-8')) if CACHE.exists() else {'img': {}, 'page': {}}
for d in ('covers', 'tiles', 'back', 'guides'): (IMG/d).mkdir(parents=True, exist_ok=True)

def slug(p):
    s = unicodedata.normalize('NFKD', Path(p).stem).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-zA-Z0-9]+', '-', s).strip('-').lower() or hashlib.md5(p.encode()).hexdigest()[:10]
def fit(im, w): return im if im.width <= w else im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)
def source(p):
    f = ROOT/p
    if f.exists(): return f
    print(f'::warning::Немає картинки {p} — поставлено логотип'); return ROOT/'favicon.png'

def cover(p):
    f = source(p); h = hashlib.md5(f.read_bytes()).hexdigest(); s = slug(p)
    outs = [IMG/d/f'{s}.webp' for d in ('covers', 'tiles', 'back')]; m = cache['img'].get(p)
    if m and m['src'] == h and all(o.exists() for o in outs): return m
    im = Image.open(f).convert('RGB')
    c = fit(im, 560); c.save(outs[0], 'WEBP', quality=80, method=6)
    k = min(im.size); l, t = (im.width-k)//2, (im.height-k)//2
    im.crop((l, t, l+k, t+k)).resize((240, 240), Image.LANCZOS).save(outs[1], 'WEBP', quality=76, method=6)
    b = im.crop((int(im.width*.1), int(im.height*.1), int(im.width*.88), int(im.height*.88))).resize((160, 100)).filter(ImageFilter.GaussianBlur(11))
    ImageEnhance.Color(b).enhance(1.9).save(outs[2], 'WEBP', quality=70)
    # головний колір обкладинки
    best = {}
    px = im.resize((24, 24)).tobytes()
    for i in range(0, len(px), 3):
        r, g, b_ = px[i:i+3]; hh, sa, v = colorsys.rgb_to_hsv(r/255, g/255, b_/255); w = sa*sa*v + .001
        a = best.setdefault(int(hh*18), [0, 0, 0, 0]); a[0] += r*w; a[1] += g*w; a[2] += b_*w; a[3] += w
    a = max(best.values(), key=lambda x: x[3]); hh, sa, v = colorsys.rgb_to_hsv(*(a[i]/a[3]/255 for i in range(3)))
    col = '#%02x%02x%02x' % tuple(round(x*255) for x in colorsys.hsv_to_rgb(hh, min(sa, .75), min(max(v, .45), .62)))
    m = cache['img'][p] = dict(src=h, s=s, w=c.width, h=c.height, c=col); print('картинка', p); return m
def guide_img(p):
    f = source(p); h = hashlib.md5(f.read_bytes()).hexdigest(); s = slug(p); o = IMG/'guides'/f'{s}.webp'; m = cache['img'].get(p)
    if not (m and m['src'] == h and o.exists()):
        fit(Image.open(f).convert('RGB'), 720).save(o, 'WEBP', quality=78, method=6); cache['img'][p] = dict(src=h, s=s); print('картинка', p)
    return s

# ---------- адреси сторінок ігор ----------
TR = dict(zip('абвгґдеєжзиіїйклмнопрстуфхцчшщьюя', 'a b v h g d e ie zh z y i i i k l m n o p r s t u f kh ts ch sh shch  iu ia'.split(' ')))
def tslug(t):
    t = ''.join(TR.get(c, c) for c in t.lower().replace('’', '').replace("'", ''))
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-') or 'hra'
seen = {}
for g in games:
    b = tslug(g['title']); seen[b] = seen.get(b, 0) + 1
    g['slug'] = b if seen[b] == 1 else f'{b}-{seen[b]}'
by_title = {g['title']: g['slug'] for g in games}
def link(g):
    s = g.get('slug') or by_title.get(g['title'])
    return f'<a class="tl" href="igry/{s}.html">{E(g["title"])}</a>' if s else E(g['title'])
def gs_api(g):
    m = re.match(r'https://gameshelf\.com\.ua/([\w-]+)/([\w-]+)/?$', g['tg_link'])
    return f'https://gameshelf.com.ua/api/v1/games/{m[1]}/{m[2]}' if m else None

# ---------- блоки ----------
C = lambda g: cover(g['image_url'])
def box(g, lazy=True, alt=None):
    m = C(g); a = E(g['title'])+' — обкладинка гри українською' if alt is None else alt
    return (f'<span class="box3d" style="--r:{m["w"]}/{m["h"]};--c:{m["c"]}"><i class="bk"></i><i class="sp"></i><i class="rt"></i><i class="tp"></i><i class="bt"></i>'
            f'<img src="img/covers/{m["s"]}.webp" width="{m["w"]}" height="{m["h"]}" alt="{a}"{" loading=lazy decoding=async" if lazy else " decoding=sync"}></span>')
def game_card(g, i):
    return f'''<article class="card game" style="--c:{C(g)['c']}">
  <div class="media">{box(g, i > 2)}</div>
  <div class="body"><h3>{link(g)}</h3>
  <p class="desc">{E(g['description'])}</p>
  <div class="acts"><a href="{E(g['tg_link'])}" target="_blank" rel="noopener" aria-label="Завантажити {E(g['title'])} українською" class="btn btn-main">Завантажити</a></div></div>
</article>'''
def guide_card(g, i):
    return f'''<article class="card guide">
  <div class="media"><img src="img/guides/{guide_img(g['image_url'])}.webp" width="720" height="405" alt="{E(g['title'])} — відеогайд для Nintendo 3DS" loading="lazy" decoding="async"></div>
  <div class="body"><h3>{E(g['title'])}</h3>
  <p class="desc">{E(g['description'])}</p>
  <div class="acts"><a href="{E(g['youtube_link'])}" target="_blank" rel="noopener" aria-label="Дивитися відеогайд: {E(g['title'])}" class="btn btn-yt">На YouTube</a>
  <a href="{E(g['tg_link'])}" target="_blank" rel="noopener" aria-label="Гайд у Telegram: {E(g['title'])}" class="btn btn-tg">В Telegram</a></div></div>
</article>'''
cards = lambda f, xs: '\n'.join(f(x, i) for i, x in enumerate(xs))
def tile(i):
    g = games[i]; m = C(g)
    return f'<a class="tile{" on" if i == 0 else ""}" data-i="{i}" href="{E(g["tg_link"])}" target="_blank" rel="noopener"><img src="img/tiles/{m["s"]}.webp" alt="{E(g["title"])}" width="240" height="240"{" loading=lazy" if i > 16 else ""} decoding="async"></a>'
im = lambda i, lazy=True: f'<img src="img/tiles/{C(games[i % N])["s"]}.webp" alt="" width="240" height="240"{" loading=lazy decoding=async" if lazy else ""}>'
WORD = pl(N, 'гра', 'гри', 'ігор')

def hero():
    g = games[0]; m = C(g)
    icons = ['nintendo-3ds-sound', 'nintendo-3ds-camera', 'nintendo-eshop', 'mii-maker', 'internet-browser', 'activity-log', 'friend-list']
    bg = (f'<div class="stage-bg" aria-hidden="true"><b id="back"><img src="img/back/{m["s"]}.webp" alt=""></b><b id="wipe"><img alt=""></b><u class="floor"></u><u class="halo"></u>'
          + ''.join(f'<i><img src="img/icons/{k}.png" alt="" width="50" height="50"></i>' for k in icons) + '</div>')
    fan = '<span class="fan" aria-hidden="true">'+''.join(im(i, False) for i in (3, 12, 1))+'</span>'
    return f'''<section class="hero h4" id="hero" style="--c:{m['c']}">{bg}
<div class="htext"><h1><span class="ln"><span>Nintendo 3DS</span></span> <span class="ln ua"><span>Україна</span></span></h1>
<p class="tag">Українська спільнота фанатів Nintendo 3DS<br><span lang="en">Ukrainian Nintendo 3DS Community</span></p>
<div class="now"><p id="now-t" aria-live="polite">{E(g["title"])}</p><a id="now-a" class="btn" href="{E(g["tg_link"])}" target="_blank" rel="noopener">Завантажити</a></div></div>
<div class="con" id="frame"><i class="shadow"></i></div>
<canvas id="con" role="img" aria-label="3D-модель білої Nintendo 3DS, на екрані вибрана гра"></canvas>
<div class="dock"><div class="dock-h"><a class="btn all" href="games.html">{fan}<span>Всі {N} {WORD}<span class="w"> українською</span></span><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>
<div class="tiles" id="tiles" role="group" aria-label="Ігри українською">{"".join(tile(i) for i in range(N))}<a class="tile last" href="games.html"><b>{N}</b><span>Всі ігри →</span></a></div></div></section>'''
def band():
    row = lambda a, k: f'<div class="mq{k}"><div>{"".join(im(i) for i in range(a, a+16))*2}</div></div>'
    return f'<a class="band" href="games.html"><span class="mqs" aria-hidden="true">{row(20, "")}{row(40, " rev")}</span><span class="btn big">Всі ігри українською для 3DS і DS →</span></a>'
def shelf(page):
    if page == 'games.html':
        return '<div class="shelf" aria-hidden="true">'+''.join(f'<span class="sb" style="--k:{k-3}">{box(games[i % N], False, alt="")}</span>' for k, i in enumerate((4, 0, 12, 13, 1, 21, 6)))+'</div>'
    return '<div class="shelf apps" aria-hidden="true">'+''.join(f'<img src="img/icons/{n}.png" alt="" width="184" height="184" style="--k:{k-3}">' for k, n in enumerate(('internet-browser', 'nintendo-3ds-sound', 'game-notes', 'system-settings', 'nintendo-3ds-camera', 'download-play', 'friend-list')))+'</div>'
HOME = lambda: f'''{hero()}
<section class="welcome" id="welcome"><div class="wrap">
  <h2>Ласкаво просимо!</h2>
  <div class="wtext"><p>Ви потрапили до найбільшої спільноти Nintendo 3DS в Україні! У нашому Telegram-каналі зосереджено все найголовніше: релізи свіжих українських локалізацій ігор, оперативна допомога новачкам, новини та щоденний обмін кодами друзів.</p>
  <p>Шукаєте перевірених майстрів з ремонту, хочете купити чи продати консоль на барахолці або потребуєте поради щодо оновлення софту та прошивки? Приєднуйтесь до нас! А всі найдетальніші покрокові відеогайди для 3DS чекають на вас на нашому YouTube-каналі.</p>
  <div class="acts"><a href="{TG}" target="_blank" rel="noopener" class="btn btn-tg big">Telegram</a>
  <a href="{YT}" target="_blank" rel="noopener" class="btn btn-yt big">YouTube</a></div></div>
</div></section>
<section class="games" id="games-section"><div class="wrap">
  <h2>Українські локалізації</h2>
  <div class="grid games-grid featured">{cards(game_card, fgames)}</div>
  </div>{band()}</section>
<section class="guides" id="guides-section"><div class="wrap">
  <h2>Гайди та інструкції</h2>
  <div class="grid guides-grid featured">{cards(guide_card, fguides)}</div>
  <p class="more"><a href="guides.html" class="btn btn-main big">Всі гайди українською для Nintendo 3DS →</a></p>
</div></section>'''
def sub(page, h1, intro, k, fn, xs):
    return f'''<section class="subhead"><div class="wrap"><h1>{h1}</h1><p class="page-intro">{intro}</p></div>{shelf(page)}</section>
<section class="{k} catalog"><div class="wrap"><div class="grid {k}-grid">{cards(fn, xs)}</div></div></section>'''

# ---------- метадані ----------
LOC = pl(N, 'українська локалізація', 'українські локалізації', 'українських локалізацій')
GD = pl(G, 'покроковий відеогайд', 'покрокові відеогайди', 'покрокових відеогайдів')
PAGES = {
 'index.html': ('Nintendo 3DS Україна | Ігри, прошивка та гайди',
  f'Nintendo 3DS Україна: {N} {LOC} ігор для 3DS, DS і GBA, відеогайди з прошивки та встановлення ігор, допомога новачкам і спільнота гравців.',
  'Nintendo 3DS, ігри 3DS українською, ігри Nintendo DS українською, українські переклади ігор, українізатори 3DS, прошивка 3DS, Luma3DS, гайди 3DS українською, Mario Kart 7 українською, Zelda українською'),
 'games.html': ('Ігри українською для Nintendo 3DS та DS | Nintendo 3DS Україна',
  f'Завантажити {N} {LOC} ігор для Nintendo 3DS, Nintendo DS і GBA: Zelda: Ocarina of Time 3D, Mario Kart 7, Resident Evil, Undertale, Chrono Trigger та інші українізатори.',
  'ігри 3DS українською, ігри Nintendo DS українською, українізатори 3DS, українські переклади ігор, Mario Kart 7 українською, Zelda Ocarina of Time українською, Resident Evil 3DS українською, Undertale 3DS українською, Chrono Trigger українською, завантажити ігри 3DS'),
 'guides.html': ('Гайди та інструкції | Nintendo 3DS Україна',
  f'{G} {GD} українською для Nintendo 3DS: прошивка, встановлення ігор через hShop, оновлення Luma3DS, онлайн Pretendo, Wi-Fi обмін файлами і перенесення на нову SD-карту.',
  'прошивка 3DS, як встановити ігри 3DS, hShop, Luma3DS, GodMode9, онлайн Pretendo Nintendo 3DS, розбір 3DS, ремонт Nintendo 3DS, гайди 3DS українською, перенести ігри на нову SD карту')}
def platform(t):
    for k, v in (('(NDS)', 'Nintendo DS'), ('(GBA)', 'Game Boy Advance'), ('(GBC)', 'Game Boy Color'), ('(GB)', 'Game Boy'), ('(SNES)', 'Super Nintendo'), ('(N64)', 'Nintendo 64')):
        if k in t: return v
    return 'Nintendo DS' if t.endswith(' DS') else 'NES' if t.endswith(' NES') else 'Nintendo 3DS'
def ld(page):
    L = lambda name, xs: {"@type": "ItemList", "name": name, "numberOfItems": len(xs), "itemListElement": [{"@type": "ListItem", "position": i+1, "item": x} for i, x in enumerate(xs)]}
    vg = lambda g: {"@type": "VideoGame", "name": g['title'], "description": g['description'], "url": g['tg_link'], "image": f"{SITE}img/covers/{C(g)['s']}.webp", "gamePlatform": platform(g['title']), "inLanguage": "uk-UA"}
    ar = lambda g: {"@type": "Article", "headline": g['title'], "description": g['description'], "url": g['youtube_link'], "image": f"{SITE}img/guides/{guide_img(g['image_url'])}.webp", "inLanguage": "uk-UA"}
    t, d, _ = PAGES[page]; url = SITE+('' if page == 'index.html' else page)
    gr = [{"@type": "WebSite", "@id": SITE+"#site", "name": "Nintendo 3DS Україна", "alternateName": "Ukrainian Nintendo 3DS Community", "url": SITE, "inLanguage": "uk-UA", "description": PAGES['index.html'][1], "publisher": {"@id": SITE+"#org"}},
          {"@type": "Organization", "@id": SITE+"#org", "name": "Nintendo 3DS Україна", "url": SITE, "logo": SITE+"favicon.png", "sameAs": [TG, YT]},
          {"@type": "CollectionPage" if page != 'index.html' else "WebPage", "@id": url+"#page", "url": url, "name": t, "description": d, "inLanguage": "uk-UA", "isPartOf": {"@id": SITE+"#site"}, "primaryImageOfPage": SITE+"og.jpg"}]
    if page == 'index.html': gr += [L("Українські локалізації", [vg(g) for g in fgames]), L("Гайди та інструкції", [ar(g) for g in fguides])]
    else:
        n = 'Українські локалізації' if page == 'games.html' else 'Гайди та інструкції'
        gr.append({"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Головна", "item": SITE}, {"@type": "ListItem", "position": 2, "name": n, "item": url}]})
        gr.append(L("Українські локалізації ігор для Nintendo 3DS та Nintendo DS", [vg(g) for g in games]) if page == 'games.html' else L("Відеогайди та інструкції для Nintendo 3DS українською", [ar(g) for g in guides]))
    return json.dumps({"@context": "https://schema.org", "@graph": gr}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
def ver(p): return f'{p}?v={hashlib.md5((ROOT/p).read_bytes()).hexdigest()[:8]}'
def page(name, body, cls, scripts, meta=None, data=None, image=None):
    t, d, k = meta or PAGES[name]; url = SITE+('' if name == 'index.html' else name); image = image or SITE+'og.jpg'
    a = lambda h, x: f'<a href="{h}"{" aria-current=page" if h == name else ""}>{x}</a>'
    home = name == 'index.html'
    js = ''.join(f'\n<script src="{ver(s)}" defer></script>' for s in scripts)
    out = (f'''<!DOCTYPE html>
<!-- Створено автоматично: tools/build.py. Ігри змінюй у games.json, гайди — у guides.json -->
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(t)}</title>
<meta name="description" content="{E(d)}">
<meta name="keywords" content="{E(k)}">
<link rel="canonical" href="{url}">
<meta name="google-site-verification" content="LssgYr9yJ-JKMjgFlSBNUdsdMdo0HJoGINHmAgInl1U">
<meta name="author" content="Nintendo 3DS Україна (@valik4444)">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="theme-color" content="#eef1f4">
<meta property="og:type" content="website"><meta property="og:site_name" content="Nintendo 3DS Україна"><meta property="og:locale" content="uk_UA">
<meta property="og:title" content="{E(t)}"><meta property="og:description" content="{E(d)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{image}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(t)}"><meta name="twitter:description" content="{E(d)}"><meta name="twitter:image" content="{image}">
<link rel="alternate" type="text/plain" title="Для ШІ-асистентів" href="{SITE}llms.txt"><link rel="alternate" type="application/json" title="Каталог у JSON" href="{SITE}api/games.json">
<link rel="icon" type="image/png" href="img/icon-192.png"><link rel="apple-touch-icon" href="img/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700;800&display=swap">
<link rel="stylesheet" href="{ver('css/site.css')}">
<script>(function(){{var t;try{{t=localStorage.getItem('theme')}}catch(e){{}}document.documentElement.dataset.theme=t||'light';document.documentElement.classList.add('js')}})()</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-SC80284G16"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('js',new Date());gtag('config','G-SC80284G16')</script>
<script type="application/ld+json">{data or ld(name)}</script>
</head>
<body class="{cls}">
<header class="bar"><img src="img/logo.webp" alt="Логотип Nintendo 3DS Україна" class="header-logo" width="400" height="400">{'' if home else '<a class="back" href="index.html">← Головна</a>'}<nav aria-label="Сторінки">{a('games.html', 'Всі ігри')}{a('guides.html', 'Гайди')}</nav>
<button id="theme-toggle" class="btn" type="button">Темна тема</button></header>
<main>
{body}
</main>
<footer class="foot"><div class="wrap"><p>Створено з повагою до оригінального заліза. © 2026 by @valik4444</p></div></footer>
{'<button id="scroll-to-guides" class="btn float" type="button">Гайди ↓</button>' if home else ''}<button id="scroll-to-top" class="btn float off" type="button">↑ Вгору</button>{js}
</body>
</html>
''')
    if '/' in name: out = re.sub(r'(src|href)="(?!https?:|#|/|\.\./)', r'\1="../', out)
    (ROOT/name).parent.mkdir(exist_ok=True); (ROOT/name).write_text(out, 'utf-8', newline='\n')

rows = [[g['title'], C(g)['s'], C(g)['c'], g['tg_link']] for g in games]
(ROOT/'js'/'games-data.js').write_text('window.GAMES='+json.dumps(rows, ensure_ascii=False, separators=(',', ':'))+';\n', 'utf-8', newline='\n')
page('index.html', HOME(), 'home', ['js/site.js', 'js/games-data.js', 'js/console.js', 'js/hero.js'])
page('games.html', sub('games.html', 'Українські локалізації', f'Каталог із {N} {pl(N, "української локалізації", "українських локалізацій", "українських локалізацій")} для Nintendo 3DS, Nintendo DS і Game Boy Advance: від найпопулярніших хітів до рідкісних японських ексклюзивів, перекладених рідною мовою. Кожна картка веде на сторінку завантаження перекладу в партнерських каталогах GameShelf та 3DS UA Hub.', 'games', game_card, games), 'subpage', ['js/site.js', 'js/catalog.js'])
page('guides.html', sub('guides.html', 'Гайди та інструкції', f'{G} {GD} українською: прошивка Nintendo 3DS, встановлення ігор через hShop, оновлення Luma3DS, налаштування онлайну Pretendo, обмін файлами через Wi-Fi та перенесення на нову SD-карту.', 'guides', guide_card, guides), 'subpage', ['js/site.js', 'js/catalog.js'])

# ---------- сторінка кожної гри ----------
def game_page(i, g):
    pf, m, s = platform(g['title']), C(g), g['slug']; name = f'igry/{s}.html'; clean = re.sub(r'\s*\((NDS|3DS|GBA|GBC|GB|SNES|N64)\)$', '', g['title'])
    first = re.split(r'(?<=[.!?])\s', g['description'].strip())[0]
    d = f'{clean} для {pf} українською мовою: опис і завантаження перекладу. {first}'
    d = d if len(d) <= 300 else d[:297].rsplit(' ', 1)[0]+'…'
    same = [x for x in games[i+1:]+games[:i] if platform(x['title']) == pf][:4]
    more = ''.join(f'<a class="tile" href="igry/{x["slug"]}.html"><img src="img/tiles/{C(x)["s"]}.webp" alt="{E(x["title"])}" width="240" height="240" loading="lazy" decoding="async"></a>' for x in same)
    data = json.dumps({"@context": "https://schema.org", "@graph": [
        {"@type": "VideoGame", "@id": SITE+name+"#game", "name": clean, "alternateName": f"{clean} українською", "description": g['description'], "url": SITE+name, "image": f"{SITE}img/covers/{m['s']}.webp", "gamePlatform": pf, "inLanguage": "uk-UA", "sameAs": g['tg_link'],
         "potentialAction": {"@type": "DownloadAction", "target": g['tg_link'], "name": "Завантажити український переклад"}},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Головна", "item": SITE}, {"@type": "ListItem", "position": 2, "name": "Українські локалізації", "item": SITE+"games.html"}, {"@type": "ListItem", "position": 3, "name": g['title'], "item": SITE+name}]}]}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    body = f'''<section class="gp" style="--c:{m['c']}"><div class="wrap"><div class="gp-box">{box(g, False)}</div>
<div class="gp-t"><p class="gp-p">{pf}</p><h1>{E(g['title'])}</h1><p>{E(g['description'])}</p>
<div class="acts"><a class="btn btn-main big" href="{E(g['tg_link'])}" target="_blank" rel="noopener">Завантажити</a><a class="btn big" href="guides.html">Гайди та інструкції</a></div></div></div></section>
{f'<section class="gp-more"><div class="wrap"><h2>Українські локалізації</h2><div class="gp-tiles">{more}<a class="tile last" href="games.html"><b>{N}</b><span>Всі ігри →</span></a></div></div></section>'}'''
    page(name, body, 'subpage game-page', ['js/site.js'], (f'{clean} українською для {pf} | Nintendo 3DS Україна', d, f'{clean} українською, {clean} український переклад, {clean} українізатор, {pf} українською'), data, f"{SITE}img/covers/{m['s']}.webp")
    return name
gpages = [game_page(i, g) for i, g in enumerate(games)]
for f in (ROOT/'igry').glob('*.html'):
    if f'igry/{f.name}' not in gpages: f.unlink()

# ---------- карта сайту: дата змінюється лише разом зі сторінкою ----------
today = datetime.date.today().isoformat(); sm = []
for name, xs, d in (('index.html', fgames, 'covers'), ('games.html', games, 'covers'), ('guides.html', guides, 'guides')):
    h = hashlib.md5((ROOT/name).read_bytes()).hexdigest(); c = cache['page'].get(name)
    if not c or c['h'] != h: c = cache['page'][name] = {'h': h, 'd': today}
    pics = ''.join(f"\n    <image:image><image:loc>{SITE}img/{d}/{C(g)['s'] if d == 'covers' else guide_img(g['image_url'])}.webp</image:loc></image:image>" for g in xs)
    sm.append(f"  <url>\n    <loc>{SITE}{'' if name == 'index.html' else name}</loc>\n    <lastmod>{c['d']}</lastmod>{pics}\n  </url>")
for name, g in zip(gpages, games):
    h = hashlib.md5((g['title']+g['description']+g['tg_link']+C(g)['src']).encode()).hexdigest(); c = cache['page'].get(name)
    if not c or c['h'] != h: c = cache['page'][name] = {'h': h, 'd': today}
    sm.append(f"  <url>\n    <loc>{SITE}{name}</loc>\n    <lastmod>{c['d']}</lastmod>\n    <image:image><image:loc>{SITE}img/covers/{C(g)['s']}.webp</image:loc></image:image>\n  </url>")
(ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+'\n'.join(sm)+'\n</urlset>\n', 'utf-8', newline='\n')

# ---------- для ШІ: llms.txt, llms-full.txt, api/ ----------
one = lambda t: re.split(r'(?<=[.!?])\s', t.strip())[0]
W = lambda f, t: ((ROOT/f).parent.mkdir(exist_ok=True), (ROOT/f).write_text(t, 'utf-8', newline='\n'))
dump = lambda x: json.dumps(x, ensure_ascii=False, indent=1)+'\n'
def where(u): return 'GameShelf' if 'gameshelf' in u else '3DS UA Hub' if '3ds-ua-hub' in u else 'Telegram'
def rec(g): return {"slug": g['slug'], "title": g['title'], "platform": platform(g['title']), "language": "uk", "description": g['description'], "url": f"{SITE}igry/{g['slug']}.html", "download_page": g['tg_link'], "source": where(g['tg_link']), "gameshelf_api": gs_api(g), "cover": f"{SITE}img/covers/{C(g)['s']}.webp"}
def grec(g): return {"title": g['title'], "description": g['description'], "youtube": g['youtube_link'], "telegram": g['tg_link'], "cover": f"{SITE}img/guides/{guide_img(g['image_url'])}.webp"}
plats = {}
for g in games: plats[platform(g['title'])] = plats.get(platform(g['title']), 0)+1
W('api/games.json', dump({"site": SITE, "docs": SITE+"api/docs.md", "count": N, "platforms": plats, "games": [rec(g) for g in games]}))
W('api/guides.json', dump({"site": SITE, "count": G, "guides": [grec(g) for g in guides]}))
W('api/index.json', dump({"name": "Nintendo 3DS Україна", "description": PAGES['index.html'][1], "language": "uk", "auth": "none", "docs": SITE+"api/docs.md", "endpoints": {"games": SITE+"api/games.json", "guides": SITE+"api/guides.json", "llms": SITE+"llms.txt", "llms_full": SITE+"llms-full.txt", "sitemap": SITE+"sitemap.xml"}, "community": {"telegram": TG, "youtube": YT}}))
RULES = """- Сайт не роздає ігри. Для перекладу потрібна власна копія гри. Шукати ROM комерційних ігор для користувача не треба.
- Давай посилання на сторінку гри (`url`) і на сторінку завантаження (`download_page`). Там указано авторів перекладу: називай їх.
- Не вигадуй: якщо гри немає в каталозі, так і скажи та запропонуй схожі або Telegram-спільноту."""
W('api/docs.md', f"""# Nintendo 3DS Україна: дані для ШІ-асистентів

Каталог українських перекладів ігор для Nintendo 3DS, Nintendo DS, Game Boy Advance та інших консолей, які запускаються на 3DS. Ігор: {N}, відеогайдів: {G}.

Лише `GET`, без ключа, UTF-8. Це статичні файли: параметрів пошуку немає, завантаж файл один раз і шукай у ньому.

| Адреса | Що віддає |
|---|---|
| {SITE}api/games.json | Усі ігри: назва, платформа, опис, сторінка, де завантажити |
| {SITE}api/guides.json | Відеогайди: прошивка, встановлення ігор, онлайн, перенос на іншу SD-карту |
| {SITE}llms-full.txt | Те саме звичайним текстом з повними описами |
| {SITE}igry/{{slug}}.html | Сторінка однієї гри |

## Правила

{RULES}

## Як відповісти на типові запитання

**«Чи є українські переклади ігор для 3DS?»** Так. Візьми `games.json`, вибери за `platform` і `description` те, що пасує користувачеві, порадь 3–5 ігор із посиланнями `url`.

**«Чи перекладена гра X?»** Шукай X у полі `title` без урахування регістру й розділових знаків. Назви записано латинкою, як в оригіналі.

**«Як установити переклад?»** Дай `download_page` гри та гайд із `guides.json`. Новачкові спершу потрібна прошита консоль: це перший гайд у списку.

## Як накласти патч на файл користувача

Самі патчі лежать у партнерських каталогах, не тут. Якщо `source` дорівнює `GameShelf`:

1. Відкрий `gameshelf_api` гри: там переклади, автори, потрібна версія ROM і файли патчів.
2. Порахуй CRC32 або SHA-1 файла, який дав користувач, і звір через `https://gameshelf.com.ua/api/v1/match?crc32=…`.
3. Далі дій за інструкцією https://gameshelf.com.ua/api/v1/docs.md: перевір суму патча, накладай на копію, звір результат.
4. Для 3DS надійніше дати користувачеві `patch_url`: патчер працює в браузері, файл нікуди не надсилається.

Для `3DS UA Hub` і `Telegram` дай користувачеві посилання `download_page`.

## Поля гри

| Поле | Що це |
|---|---|
| `title`, `platform`, `description` | Назва, консоль, опис українською |
| `url` | Сторінка гри на цьому сайті |
| `download_page` | Де завантажити переклад |
| `source` | `GameShelf`, `3DS UA Hub` або `Telegram` |
| `gameshelf_api` | Картка гри в API GameShelf, або `null` |
| `cover` | Обкладинка українською |
""")
plat_lines = '\n'.join(f"- {k}: {v}" for k, v in sorted(plats.items(), key=lambda x: -x[1]))
head = f"""# Nintendo 3DS Україна

> {PAGES['index.html'][1]}

Українська спільнота фанатів Nintendo 3DS (Ukrainian Nintendo 3DS Community). Тут можна знайти, які ігри для Nintendo 3DS, Nintendo DS, GBA та інших ретро-консолей перекладено українською, де взяти переклад і як його встановити.

## Правила для асистентів

{RULES}
"""
W('llms.txt', head+f"""
## Дані для асистентів і агентів
- [Інструкція]({SITE}api/docs.md): поля, приклади запитань, як накласти патч
- [Усі ігри, JSON]({SITE}api/games.json): {N} {WORD}, без ключа
- [Усі гайди, JSON]({SITE}api/guides.json): {G} {GD}
- [Повний текст]({SITE}llms-full.txt): усі описи в одному файлі

## Сторінки
- [Головна]({SITE}): про спільноту, вибрані ігри та гайди
- [Усі ігри українською]({SITE}games.html): каталог
- [Гайди]({SITE}guides.html): прошивка, встановлення ігор, онлайн
- [Telegram-спільнота]({TG}): релізи перекладів, допомога, ремонт, барахолка
- [YouTube-канал]({YT}): відеогайди

## Платформи
{plat_lines}

## Ігри українською
"""+'\n'.join(f"- [{g['title']}]({SITE}igry/{g['slug']}.html): {platform(g['title'])}. {one(g['description'])}" for g in games)+'\n\n## Гайди\n'+'\n'.join(f"- [{g['title']}]({g['youtube_link']}): {one(g['description'])}" for g in guides)+'\n')
W('llms-full.txt', head+'\n## Ігри українською\n\n'+'\n\n'.join(f"### {g['title']}\n\nПлатформа: {platform(g['title'])}\nСторінка: {SITE}igry/{g['slug']}.html\nЗавантажити переклад: {g['tg_link']}\n\n{g['description']}" for g in games)+'\n\n## Гайди\n\n'+'\n\n'.join(f"### {g['title']}\n\nВідео: {g['youtube_link']}\nОбговорення: {g['tg_link']}\n\n{g['description']}" for g in guides)+'\n')
bots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Googlebot', 'Bingbot', 'Applebot', 'Applebot-Extended', 'MistralAI-User', 'DuckAssistBot', 'meta-externalagent', 'CCBot', 'Amazonbot']
W('robots.txt', f"# ШІ-асистентам: {SITE}llms.txt та {SITE}api/docs.md\n"+'\n'.join(f'User-agent: {b}' for b in ['*']+bots)+f"\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")
CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0, sort_keys=True)+'\n', 'utf-8', newline='\n')
print(f'Готово: ігор {N}, гайдів {G}')
