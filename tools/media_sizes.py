"""Run after replacing any video or cover, before building the beta."""
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
files = sorted((root/'assets/video').glob('*.mp4'))
sizes = {int(p.stem): [p.stat().st_size, p.with_suffix('.jpg').stat().st_size] for p in files}
(root/'media-sizes.js').write_text('const filmBytes = '+json.dumps(sizes, indent=1)+';\n')
