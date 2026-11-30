"""Build static readable evidence from the canonical measured records."""
from pathlib import Path
from html import escape as e
import json
import shutil
ROOT=Path(__file__).resolve().parent.parent
D=ROOT/'dist'
(D/'assets').mkdir(exist_ok=True)
for asset in ['logo.svg', 'conceptimg.png']:
 shutil.copyfile(ROOT/'ref'/asset,D/'assets'/asset)
cases=json.loads((D/'data/cases.json').read_text())

def record(run):
 complete=run['status']=='completed'
 label=run.get('raw_score_label') if complete else '점수 미확보'
 value=run.get('raw_score') if complete else '—'
 meta=[]
 if complete and run['detector']=='zerogpt':
  meta.append('분류: '+run['raw_classification']+' / 배지: '+run['raw_badge'])
  meta.append('Confidence: '+run['raw_confidence'])
 elif complete:
  meta.append('Face manipulation '+run['raw_face_manipulation']+' / 종합 표시 '+run['raw_combined_score'])
  meta.append(run['raw_verdict'])
 else:
  meta.append({'blocked_content_plan':'요금제 관련 처리 제한으로 점수를 받지 못했습니다.','no_result_observed':'업로드 후 결과 수신을 확인하지 못했습니다.','usage_limit':'무료 한도에 도달해 중단했습니다.'}.get(run['status'],'점수 결과를 확인하지 못했습니다.'))
 warning=''
 if run.get('raw_score_label')=='Digitally Edited Likelihood':warning='AI 생성 지표가 아닌 디지털 편집 지표입니다.'
 if run.get('raw_warning'):warning='이미지가 작아 확실히 분류하기 어렵다는 안내가 함께 표시됐습니다.'
 links=[]
 for key,title in [('screenshot_path','보존한 화면'),('tool_stdout_path','반환 UI 기록')]:
  if run['evidence'].get(key):links.append('<a href="research/pilot/'+e(run['evidence'][key],quote=True)+'">'+title+'</a>')
 return '<div class="detector-record" data-run-id="'+run['run_id']+'"><h3>'+('ZeroGPT' if run['detector']=='zerogpt' else 'Sightengine')+'</h3><div class="record-main"><span class="record-label" data-score-label>'+e(label)+'</span><strong class="record-value" data-score-value>'+e(value)+'</strong></div><p class="record-meta">'+'<br>'.join(e(x) for x in meta)+'</p>'+('<p class="record-warning">'+e(warning)+'</p>' if warning else '')+('<p class="record-links">'+' · '.join(links)+'</p>' if links else '')+'</div>'

def gallery(case):
 text={'archive-dali-1948':('현실도 가끔, 합성처럼 보입니다.','물과 고양이, 의자와 사람이 공중에 떠 있는 장면. 기관은 이 파일을 Dali Atomicus의 리터칭 전 사진과 유사한 판본으로 설명합니다. 연출된 촬영과 AI 생성은 같은 말이 아닙니다.'),'259237855':('익숙하다는 것이 증거가 될까요.','웃는 디카프리오의 재유통 영상 캡처입니다. 정확한 원본 프레임의 1차 출처 대조는 아직 남아 있어요. 익숙한 얼굴이라는 사실이 현재 파일의 편집 이력을 모두 말해주지는 않습니다.'),'archive-trump-2017':('처음의 96%는 재현되지 않았어요.','미국 의회도서관이 제공한 2017년 공식 초상의 JPEG 판본입니다. 이번에 확보한 파일은 ZeroGPT AI 지표 3%, Sightengine GenAI 0%로 표시됐어요.')}
 heading,copy=text[case['id']]
 extra=''
 if case['id']=='archive-trump-2017':extra='<aside class="provided-record"><strong>제공받은 화면: 96% FAKE</strong><p>화면 속 정확한 입력 파일·검사 시점·모델이 이번과 같은지 확인하지 못했습니다. 직접 실행한 결과와 분리하며, 이 차이를 탐지기의 모순이나 성능 변화로 단정하지 않습니다.</p><a href="research/pilot/evidence/provided-trump-96.png">제공받은 화면 확인</a></aside>'
 return '<article class="case-card" id="case-'+case['id']+'"><figure><a href="'+e(case['image'],quote=True)+'"><img src="'+e(case['image'],quote=True)+'" alt="'+e(case['title'],quote=True)+'" loading="lazy"></a><figcaption class="case-caption">'+e(case['title'])+'</figcaption></figure><div><h3 class="case-title">'+heading+'</h3><p class="case-origin">'+copy+'</p><details class="evidence-fold"><summary><span>검사·출처 기록 펼치기</span><span class="fold-sign" aria-hidden="true"></span></summary><div class="fold-body">'+''.join(record(r) for r in case['runs'])+extra+'<p>'+e(case['origin'])+'</p><a class="text-link" href="'+e(case['source_url'],quote=True)+'" target="_blank" rel="noopener">출처와 촬영 경위 확인</a></div></details></div></article>'

html=(ROOT/'src/index.html').read_text()
html=html.replace('{{first-record}}',''.join(record(r) for r in cases[0]['runs']))
html=html.replace('{{gallery-cases}}',''.join(gallery(c) for c in cases[1:]))
html=html.replace('{{dot-grid}}',''.join('<i'+(' class="on"' if i<61 else '')+' aria-hidden="true"></i>' for i in range(100)))
# JSON cannot terminate its inert script tag, even if source text someday contains HTML.
payload=json.dumps(cases,ensure_ascii=False).replace('<','\\u003c')
html=html.replace('<script type="module" src="app.js"></script>','<script type="application/json" id="case-data">'+payload+'</script>\n<script type="module" src="app.js"></script>')
assert '{{' not in html
(D/'index.html').write_text(html)
print('Built readable editorial with 4 cases and original run IDs.')
