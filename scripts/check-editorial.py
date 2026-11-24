"""Validate the generated artifact against original records and packaged files."""
from pathlib import Path
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import hashlib,json,re
ROOT=Path(__file__).resolve().parent.parent;D=ROOT/'dist'
class Document(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.refs=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if a.get('id'):self.ids.append(a['id'])
  for key in ['src','href']:
   if a.get(key):self.refs.append(a[key])
docs={}
for f in D.rglob('*.html'):
 doc=Document();doc.feed(f.read_text());assert len(doc.ids)==len(set(doc.ids)),f'duplicate ID in {f}';docs[f.resolve()]=doc
links=0
for f,doc in docs.items():
 for raw in doc.refs:
  u=urlsplit(raw)
  if u.scheme or u.netloc:continue
  target=(f.parent/unquote(u.path)).resolve() if u.path else f
  assert target.exists(),f'missing local resource: {f} -> {raw}'
  if u.fragment and target in docs:assert unquote(u.fragment) in docs[target].ids,f'missing anchor: {f} -> {raw}'
  links+=1
manifest=json.loads((ROOT/'data/photo-collection/manifest.json').read_text())
for im in manifest['images']:
 assert hashlib.sha256((D/'research'/im['local_path']).read_bytes()).hexdigest()==im['sha256'],im['id']
for name,digest in json.loads((D/'data/journal-preservation.json').read_text()).items():
 assert hashlib.sha256((D/name).read_bytes()).hexdigest()==digest,f'original journal changed: {name}'
runs={r['run_id']:r for r in json.loads((ROOT/'data/photo-collection/pilot/results.json').read_text())['runs']}
cases=json.loads((D/'data/cases.json').read_text());html=(D/'index.html').read_text()
for case in cases:
 for run in case['runs']:
  assert run==runs[run['run_id']],run['run_id']
  pattern=r'<div class="detector-record" data-run-id="'+re.escape(run['run_id'])+r'">.*?data-score-label>(.*?)</span>.*?data-score-value>(.*?)</strong>'
  found=re.findall(pattern,html,re.S);assert len(found)==1,run['run_id']
  label,value=map(unescape,found[0]);completed=run['status']=='completed'
  assert label==(run['raw_score_label'] if completed else '점수 미확보'),run['run_id']
  assert value==(run['raw_score'] if completed else '—'),run['run_id']
payload=re.search(r'<script type="application/json" id="case-data">(.*?)</script>',html,re.S)[1]
assert json.loads(payload)==cases
assert html.count('<i class="on" aria-hidden="true"></i>')==61
assert html.count('<i aria-hidden="true"></i>')==39
assert '{{' not in html
checks={'status':'passed','local_links_and_anchors_checked':links,'unchanged_image_hashes_checked':len(manifest['images']),'preserved_journal_files':3,'generated_cases':len(cases),'source_matched_detector_outcomes':sum(len(x['runs']) for x in cases),'embedded_data_matches_canonical_records':True}
(ROOT/'test/static-checks.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(checks,ensure_ascii=False))
