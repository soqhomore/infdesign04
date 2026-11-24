"""Preserve the old journal and package the measured evidence, without re-encoding."""
from pathlib import Path
import hashlib
import json
import shutil

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
originals = {}
for source, target in [('style.css', 'journal.css'), ('app.js', 'journal.js')]:
    dst = DIST / target
    if not dst.exists():
        shutil.copyfile(DIST / source, dst)
    originals[target] = hashlib.sha256(dst.read_bytes()).hexdigest()
old = DIST / 'journal.html'
if not old.exists():
    html = (DIST / 'index.html').read_text()
    old.write_text(html.replace('href="style.css"', 'href="journal.css"')
                  .replace('src="app.js"', 'src="journal.js"'))
originals['journal.html'] = hashlib.sha256(old.read_bytes()).hexdigest()

source = ROOT / 'data' / 'photo-collection'
target = DIST / 'research'
shutil.copytree(source, target, dirs_exist_ok=True)
manifest = json.loads((source / 'manifest.json').read_text())
images = {im['id']: im for im in manifest['images']}
for im in images.values():
    assert hashlib.sha256((target / im['local_path']).read_bytes()).hexdigest() == im['sha256']

report = json.loads((source / 'pilot/results.json').read_text())
ids = ['97984', 'archive-dali-1948', '259237855', 'archive-trump-2017']
cases = []
for image_id in ids:
    im = images[image_id]
    cases.append({'id': image_id, 'title': im['title'], 'image': 'research/' + im['local_path'],
                  'origin': im['origin'], 'kind': im['kind'], 'sha256': im['sha256'],
                  'source_url': im.get('origin_url') or im.get('download_source_page') or im['url'],
                  'runs': [run for run in report['runs'] if run['image_id'] == image_id]})
(DIST / 'data').mkdir(exist_ok=True)
(DIST / 'data/cases.json').write_text(json.dumps(cases, ensure_ascii=False, indent=2) + '\n')
(DIST / 'data/journal-preservation.json').write_text(json.dumps(originals, indent=2) + '\n')
print(f'Preserved journal; packaged {len(images)} unchanged images and {len(cases)} cases.')
