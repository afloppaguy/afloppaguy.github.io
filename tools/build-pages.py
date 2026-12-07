"""Makes afloppaguy.com/work, /about and /contact real pages.

GitHub Pages serves /contact from contact.html, so each clean URL needs its own file.
This copies the main index.html to work.html, about.html and contact.html, changing only
the canonical link and share URL. Run it after every edit to index.html:

    python tools/build-pages.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://afloppaguy.com/'
source = (ROOT / 'index.html').read_text(encoding='utf-8')

for page in ['work', 'about', 'contact']:
    html = source.replace(f'<link rel="canonical" href="{SITE}">', f'<link rel="canonical" href="{SITE}{page}">')
    html = html.replace(f'<meta property="og:url" content="{SITE}">', f'<meta property="og:url" content="{SITE}{page}">')
    out = ROOT / f'{page}.html'
    out.write_text(html, encoding='utf-8')
    print('wrote', out.relative_to(ROOT))
