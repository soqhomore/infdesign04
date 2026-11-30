"""Package the local editing workspace and a six-scene manuscript preview."""
from pathlib import Path
from html import escape
import re
import shutil

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / 'dist'
(D / 'assets').mkdir(exist_ok=True)
for asset in ['logo.svg', 'conceptimg.png']:
    shutil.copyfile(ROOT / 'ref' / asset, D / 'assets' / asset)
vendor = D / 'vendor'
vendor.mkdir(exist_ok=True)
module = vendor / 'three.module.min.js'
if not module.exists():
    source = ROOT.parent / 'creative-graphics-toolkit/upstream/cinderwatch/vendor'
    shutil.copyfile(source / 'three.module.min.js', module)
    shutil.copyfile(source / 'LICENSE-three.txt', vendor / 'LICENSE-three.txt')
text = module.read_text()
match = re.search(r'export\{([^}]+)\};?\s*$', text)
if not match:
    raise ValueError('Expected the bundled Three.js r170 export block')
exports = []
for entry in match[1].split(','):
    pair = entry.strip().split(' as ')
    exports.append(f'{pair[-1]}:{pair[0]}')
(vendor / 'three.global.js').write_text('(function(){\n' + text[:match.start()] + '\nwindow.THREE={' + ','.join(exports) + '};\n})();\n')

manuscript = (ROOT / 'docs/editorial/manuscript-2026-11-30.md').read_text()
body = manuscript.split('*입증하면 된다는데*\n\n', 1)[1].strip()
paragraphs = body.split('\n\n')
starts = ['HCI와 HRI', '연구는 팀원들과', '비슷한 경험을', '최연구는', '평가자가 글이', '그 절차가 보이지']
indices = [next(i for i, p in enumerate(paragraphs) if p.startswith(start)) for start in starts] + [len(paragraphs)]
scenes = [('submission', '제출 앞에서'), ('process', '만들어진 과정'), ('interview', '입증만 하면 된다'), ('numbers', '숫자를 의심하면서도'), ('questions', '무엇을 설명해야 하나'), ('enough', '충분한 설명')]
notes = ['실제 검사 결과지나 점수를 전시한 것이 아닙니다.', 'AI 활용 범위와 실제 거절 통보 유무는 저자 확인 대상입니다.', '인용의 원문 맥락·공개 동의·익명 범위와 교수 발언의 전달 경로는 확인 대기입니다.', '칼럼에서 보고된 사례입니다. 이 프로젝트의 직접 재현 실험이 아닙니다.', '아래는 확인할 자료의 종류입니다. 저자의 실제 증빙을 확보했다는 뜻이 아닙니다.', '기록을 모았다는 행동과 관련 규정·검토 절차는 확인 대기입니다.']
questions = [('연구 주제와 판단은 어떻게 정했나', '실제 초기 기획·회의 기록', '최종 문장의 모든 작성 주체를 증명하지 않습니다.'), ('AI는 어디에 사용했나', '저자의 활용 설명·제공 가능한 사용 기록', '전체 사용을 빠짐없이 담았다고 단정할 수 없습니다.'), ('문장을 어떻게 수정했나', '실제 초안·버전 비교', '기록이 없는 구간은 남습니다.'), ('이 사용은 허용되는가', '해당 제출 시점의 학회·과제 규정', '다른 학회나 과제에 그대로 적용되지 않습니다.'), ('내용을 이해하고 책임질 수 있나', '근거·인용 확인과 저자의 설명', '문체 점수만으로 판단할 수 없습니다.')]
sections = []
for n, (id, title) in enumerate(scenes):
    prose = ''
    for p in paragraphs[indices[n]:indices[n+1]]:
        quote = p.startswith('> ')
        safe = escape(p[2:] if quote else p)
        safe = re.sub(r'\[([123])\]', r'<a href="#source-\1">[\1]</a>', safe)
        prose += ('<blockquote><p>' + safe + '</p></blockquote>') if quote else '<p>' + safe + '</p>'
    extra = ''
    if id == 'questions':
        extra = '<div class="evidence-questions">' + ''.join(f'<details><summary>{escape(q)}</summary><p><strong>확인할 자료</strong><br>{escape(record)}</p><p><strong>자료의 한계</strong><br>{escape(limit)}</p></details>' for q, record, limit in questions) + '</div>'
    sections.append(f'<section class="story-section" id="{id}" aria-labelledby="title-{id}"><header class="scene-heading"><p class="scene-label"><span>{n+1:02d}</span> / 06</p><h2 id="title-{id}">{title}</h2></header><div class="scene-reading"><div class="story-prose">{prose}</div>{extra}</div><aside class="planning-note"><span>기획 메모</span><p>{notes[n]}</p></aside></section>')
sources = [('https://www.kyosu.net/news/articleView.html?idxno=140837', '최연구 · AI 탐지기, 또 다른 불신과 혼란 부른다 · 교수신문'), ('https://www.insidehighered.com/opinion/columns/higher-ed-gamma/2025/04/02/apparently-im-bot', 'Steven Mintz · Writing in the Age of AI Suspicion · 2025-04-02'), ('https://www.news2day.co.kr/article/20260625500031', '김동헌 · 검증까지 AI에게 맡길 것인가 · 2026-06-25')]
html = '''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#dedbcf"><title>아기들의 재판 — 입증하면 된다는데</title><meta name="description" content="입증하면 된다는데, 어디까지 설명해야 충분한가. 판단하는 나와 설명하는 나 사이의 이야기."><link rel="stylesheet" href="story.css"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;800;900&display=swap" rel="stylesheet"></head>
<body data-studio-document="story"><a class="skip-link" href="#submission">본문으로 건너뛰기</a>
<header class="story-header"><a class="story-brand" href="#cover">아기들의 재판</a><span>판단하는 나와, 설명하는 나.</span><nav aria-label="문서 탐색"><a href="#sources">출처와 기록</a><a href="studio.html">편집 작업실</a></nav></header>
<main><section class="story-intro" id="cover" aria-labelledby="story-title"><div class="intro-type"><p class="intro-kicker">의심과 설명 사이의 이야기</p><h1 class="wordmark" id="story-title"><img src="assets/logo.svg" alt="아기들의 재판" width="613" height="448"></h1><h2 class="intro-question">입증하면 된다는데,<br>어디까지 설명해야<br>충분한가.</h2><a class="story-start" href="#submission"><span>이야기 읽기</span><span aria-hidden="true">↓</span></a></div><figure class="intro-image"><img src="assets/conceptimg.png" alt="푸른 천이 드리워진 법정. 아기 판사와 변호인, 방청객이 각자의 자리에서 재판을 기다리고 있다." width="1487" height="1000" fetchpriority="high"><figcaption><span>판단하는 자리. 설명하는 자리.</span><span>아기들의 법정 · 비주얼 컨셉</span></figcaption></figure></section>
<nav class="story-contents" aria-label="여섯 장의 이야기">'''
html += ''.join(f'<a href="#{id}"><span>{n+1:02d}</span><strong>{title}</strong></a>' for n, (id, title) in enumerate(scenes)) + '</nav>'
html += ''.join(sections)
html += '<section class="story-sources" id="sources"><header><p class="scene-label">이야기 옆의 기록</p><h2>출처와 기록</h2></header><div><ol>' + ''.join(f'<li id="source-{i+1}"><a href="{url}" target="_blank" rel="noopener">{escape(title)}</a></li>' for i,(url,title) in enumerate(sources)) + '</ol><p class="draft-note">원고는 2026-11-30 편집 초안입니다. 공개 확정본이 아닙니다. 원고의 문장은 유지하고 장면 제목과 기획 메모를 덧붙였습니다.</p></div></section></main><footer class="story-footer"><a class="footer-brand" href="#cover">아기들의 재판</a><p>서로의 설명을 조금 더 오래 듣기.</p><nav aria-label="관련 자료"><a href="studio.html">편집 작업실</a><a href="preview.html">기존 에디토리얼</a><a href="journal.html">기존 저널</a><a href="research/index.html">사진 실험 자료</a></nav></footer><script src="studio-settings.js"></script><script src="studio-bridge.js"></script></body></html>'
(D / 'story.html').write_text(html)
print('Built studio vendor bundle and six-scene story preview. Original manuscript unchanged.')
