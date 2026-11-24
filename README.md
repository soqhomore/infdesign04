# 아기들의 재판

사진의 첫 판단 → 검사·출처 열람 → 필자의 저널 → 증명 부담 → 재판단으로 이어지는 모바일 인터랙티브 에디토리얼입니다.

## 바로 보기

`dist/preview.html`을 브라우저로 여세요. CSS와 JavaScript를 포함한 직접 실행용 파일이라 로컬 서버가 필요 없습니다. `dist` 안의 사진·기록 폴더는 함께 유지하세요. 웹폰트를 불러오지 못하면 시스템 글꼴로 표시합니다.

- `dist/index.html`: 정적 웹 서버의 기본 진입점.
- `dist/preview.html`: 파일을 직접 열어보는 버전. 같은 코드에서 생성합니다.
- `dist/journal.html`: 보존한 기존 저널 전문.
- `dist/research/index.html`: 사진 수집함과 검사 파일럿.

## 수정과 재생성

본문 템플릿은 `src/index.html`, 스타일과 동작은 `dist/style.css`, `dist/app.js`, `dist/session.mjs`입니다. 검사 값은 `data/photo-collection/pilot/results.json`을 원천으로 씁니다.

```sh
python3 scripts/prepare-editorial.py
python3 scripts/build-editorial.py
python3 scripts/package-preview.py
node --test
python3 scripts/check-editorial.py
```

기존 `dist/journal.html`, `journal.css`, `journal.js`는 최초 보존본입니다. 원본 저널을 지우지 말고 유지하세요. JavaScript 상태 테스트와 정적 기록·링크 검사는 로컬에서 실행할 수 있습니다. 브라우저 관측은 `test/browser-checks.json`, 화면은 `test/screenshots/`에 있습니다.

## 현재 상태

2026-11-24 승인 설계의 첫 구현입니다. 상태·지표 테스트 8개, 320–430px 및 데스크톱 레이아웃, 200% 글자, 짧은 가로 화면 목차, 키보드, 모션 감소, 앱 스크립트 없이 읽는 경로를 확인했습니다. 실제 모바일 기기의 Safari/Chrome 검증과 온라인 배포는 아직 하지 않았습니다. 최종 로고 벡터와 자유 탐색 3D 법정은 이 버전의 범위에 포함하지 않습니다.

## 다른 세션에서 이어가기

프로젝트 폴더를 열고 루트의 `CLI_HANDOFF.md` 및 `docs/superpowers/specs/2026-11-24-mobile-editorial-design.md`를 먼저 읽게 하세요. 계정 인증 정보와 Git 이력은 이동용 파일에 포함하지 않습니다. 현재 작업 폴더는 기존 Git 저장소에 첫 커밋이 없는 상태이며, 이번 변경도 별도로 커밋하거나 원격에 전송하지 않았습니다.
