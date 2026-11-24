"""Produce a no-import preview that works when opened directly from the filesystem."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parent.parent
D=ROOT/'dist'
html=(D/'index.html').read_text()
css=(D/'style.css').read_text()
core=(D/'session.mjs').read_text().replace('export function ', 'function ')
app=re.sub(r'^import .*?;\n','',(D/'app.js').read_text(),count=1)
combined='(() => {\n'+core+'\n'+app+'\n})();'
assert '</script' not in combined.lower()
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
html=html.replace('<script type="module" src="app.js"></script>','<script>'+combined+'</script>')
(D/'preview.html').write_text(html)
print('Built dist/preview.html: direct file preview, no server or module imports required.')
