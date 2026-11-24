# Mobile editorial Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan in this session. User approved the design and implementation on 2026-11-24.

**Goal:** 모바일에서 사진의 첫 판단, 실제 검사·출처 열람, 필자의 저널, 재판단을 이어 경험한다.

**Architecture:** 기존 buildless HTML/CSS/JavaScript를 유지한다. HTML은 읽을 수 있는 전체 본문과 검사 기록을 제공하고, JavaScript는 선택·열람·페이지 내 비교를 향상한다. 검사 원천 자료는 그대로 배포 폴더에 복사한다.

**Tech Stack:** HTML, CSS, ES modules, Node built-in test runner, Python standard library for asset preparation.

**Spec:** `docs/superpowers/specs/2026-11-24-mobile-editorial-design.md`

## Global Constraints

- 로고 1안, 배경 #eee9df, 먹색 #22201e, 주홍 #c8462e, 올리브 #747962.
- 320px 이상, 터치 대상 최소 44px, 본문 16–18px, 모션 감소와 키보드 경로.
- 원사진 바이트 보존. `<10%`, Digitally Edited, 점수 미확보를 원뜻 그대로 표시.
- 선택은 탭 메모리만 사용. 원격 실시간 검사·분석 수집·계정·공개 배포 없음.
- 기존 저널과 원자료 보존. JavaScript 없이도 핵심 내용과 결과에 접근 가능.

## Review Focus

- 첫 선택을 하지 않은 방문자에게 임의의 첫 선택을 만들어 주지 않는다.
- 증거를 연 뒤 첫 판단을 변경하면 최초 기록이 사라지지 않는다.
- 가로 넘김 없이 이전/다음 버튼과 키보드로 모든 사진에 접근한다.
- 작은 높이·큰 글자·모션 감소에서 문서와 제어가 잘리지 않는다.
- 원자료·읽기용 저널 링크가 배포 폴더 안에서 유효하다.

## Task 1: Preserve and prepare evidence

Files: `scripts/prepare-editorial.py`, `dist/journal.html`, `dist/journal.css`, `dist/journal.js`, `dist/research/**`, `dist/data/cases.json`.

- [x] 기존 세 파일을 별도 이름으로 보존하고 HTML의 CSS/JS 경로만 교체한다.
- [x] 수집함을 dist/research로 복사하고 이미지 해시를 원천 manifest와 대조한다.
- [x] 네 사건(Disaster Girl, 달리, Leo, 트럼프)의 순서와 원래 run_id를 담은 cases.json을 생성한다.
- [x] Check: preparation command exits 0; all 22 image hashes match; original journal hashes preserved in record.

## Task 2: Judgment and indicator semantics

Files: `test/editorial.test.mjs`, `dist/session.mjs`.

Interfaces: `createSession()`, `chooseInitial(session, choice)`, `openEvidence(session)`, `reviseChoice(session, choice)`, `reflection(session)`, `indicator(run)`.

- [x] Node tests first: skipping never invents a choice; opening freezes initial choice; revised choice preserves initial; invalid choice rejected; indicator preserves exact label, upper bound, and missing scores.
- [x] Run `node --test test/editorial.test.mjs`, observe missing feature failure.
- [x] Implement pure session transitions and faithful indicator display, then pass the tests.

## Task 3: Editorial and interaction

Files: `dist/index.html`, `dist/style.css`, `dist/app.js`.

- [x] Build approved story with black two-line logo, sculptural photo cover, first judgment, evidence comparison, original prose, paper stack, research comparison, second judgment, final seat choice, sources.
- [x] Consume session.mjs and cases.json; static record text also remains readable when enhancement fails.
- [x] Use native details for evidence, buttons plus native horizontal scroll, no modal focus trap, IntersectionObserver only for chapter/progress and limited ambient depth.
- [x] Node syntax checks; source-data assertions; static local asset/anchor validation. No implementation-mirroring tests for reversible visual changes.

## Task 4: Verify and hand off

Files: `test/browser-checks.json` or equivalent recorded browser observations, `docs/superpowers/plans/2026-11-24-mobile-editorial-progress.md`, root `CLI_HANDOFF.md`.

- [x] Test complete choice/reveal/read/revise/seat path and skip path in browser if available.
- [x] Review screenshots at 360,390,430 and desktop; check short viewport, large text, keyboard, reduced motion, JS disabled, console and local links.
- [x] Fresh reviewer checks whole implementation and source fidelity. Fix material findings and rerun affected checks.
- [x] Package local execution version, update handoff, report actual checks and any limits. Do not publish.

## Execution notes

The existing Git repository is unborn (main has no commits) and all content is untracked. Linked worktrees and commit ranges are unavailable without first adopting all prior files into history. Work in the user-selected workspace with immutable old-journal copies; do not initialize a new history or commit unrelated research as a side effect. The normal worktree/commit helper steps are replaced by file preservation hashes and a progress ledger. The user already approved implementation; no repeat approval gate is needed for this plan's routine steps.
