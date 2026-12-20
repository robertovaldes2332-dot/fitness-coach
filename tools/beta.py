"""Build only the public Pages assets, excluding docs, backups, development files."""
import json
from pathlib import Path
import re
import shutil
import sys

root = Path(__file__).resolve().parents[1]
target = Path(sys.argv[1]).resolve()
assert target != root
target.mkdir(parents=True, exist_ok=True)
html = (root/'index.html').read_text().replace('Mi Coach Fitness</title>', 'Coach Beta</title><meta name="apple-mobile-web-app-title" content="Coach Beta"><meta name="robots" content="noindex,nofollow">')
html = html.replace('Mi Coach <span>Fitness</span>', 'Mi Coach <span>Beta 9.0</span>')
(target/'index.html').write_text(html)
(target/'.nojekyll').touch()
for name in re.findall(r'(?:href|src)="([\w.-]+\.(?:css|js))\?',html)+['sw.js']:
    src = (root/name).read_text()
    src = src.replace('fitcoach','coachbeta83').replace('mi-coach-', 'coachbeta83-')
    src = src.replace("caches.match(event.request)", "caches.open(CACHE).then(cache=>cache.match(event.request))")
    src = src.replace('${greeting}, Roberto','${greeting}').replace('mi-coach-respaldo','coachbeta83-respaldo')
    assert 'fitcoach' not in src and 'mi-coach-' not in src
    (target/name).write_text(src)
manifest=json.loads((root/'manifest.webmanifest').read_text())
manifest.update(name='Mi Coach Fitness · Beta',short_name='Coach Beta')
(target/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
(target/'assets/muscles').mkdir(parents=True, exist_ok=True)
for item in (root/'assets/muscles').glob('*.webp'):
    shutil.copyfile(item,target/'assets/muscles'/item.name)
for size in [192,512]:
    shutil.copyfile(root/f'assets/beta-{size}.png',target/f'icon-{size}.png')
shutil.copytree(root/'assets/video',target/'assets/video',dirs_exist_ok=True)
