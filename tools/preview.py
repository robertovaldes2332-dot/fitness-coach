"""Genera una copia HTML de prueba con almacenamiento independiente."""
import base64
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
html = (root / "index.html").read_text()
html = re.sub(r'<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>', '', html)
html = re.sub(r'<link rel="stylesheet" href="([\w.-]+)\?[^"]+">',
              lambda match: '<style>' + (root / match[1]).read_text() + '</style>', html)
images = {p.stem: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode()
          for p in (root / 'assets/muscles').glob('*.webp')}
media = {p.name: 'data:' + ('video/mp4' if p.suffix == '.mp4' else 'image/jpeg') + ';base64,' + base64.b64encode(p.read_bytes()).decode()
         for p in (root/'assets/video').glob('*') if p.suffix in {'.jpg','.mp4'}}
html = html.replace('<body>', '<body><script>const previewMedia=' + json.dumps(media) + ';</script>')
html = html.replace('<body>', '<body><script>const previewImages=' + json.dumps(images) + ';</script>')
html = html.replace('Mi Coach <span>Fitness</span>', 'Mi Coach <span>V8 · Prueba</span>')

def script(match):
    js = (root / match[1]).read_text()
    js = js.replace("'assets/video/'+n+'.'+ext", "previewMedia[n+'.'+ext]")
    js = js.replace('href="assets/video/CREDITS.md"', 'href="https://github.com/robertovaldes2332-dot/fitness-coach-beta/blob/main/assets/video/CREDITS.md"')
    js = js.replace('assets/muscles/${g}.webp', '${previewImages[g]}')
    js = js.replace("if('serviceWorker'in navigator)", "if(false)")
    js = re.sub(r"""(['"])fitcoach(?=['"-])""", r'\1preview-v82-fitcoach', js)
    return '<script>' + js + '</script>'

html = re.sub(r'<script src="([\w.-]+)\?[^"]+"></script>', script, html)
Path(sys.argv[1]).write_text(html)
