# Execution ledger — mobile editorial

Plan: `2026-11-24-mobile-editorial.md`. Spec approved by user on 2026-11-24.

- Ruling: Implement in the existing unborn checkout and preserve original journal files with hashes. No existing commit can serve as a worktree base; creating project history is outside the requested change.
- Ruling: Execute inline in this session, with one fresh final reviewer. User approval authorizes implementation and routine implementation choices; do not ask again for a process preference.
- Browser access host currently unavailable through CUA. Local preview and available browser QA alternatives will be checked without claiming unobserved results.

## Completion record

- Task 1: complete. Original journal copied to journal.html/css/js, preservation hashes recorded; all 22 source image hashes match dist/research copies.
- Task 2: complete. Eight Node tests pass; missing module was observed before implementation, and the later retroactive-vote regression failed before its correction.
- Task 3: complete. Approved cover, four photo cases, native evidence folds, journal, paper scene, study comparison, revision and seat selection implemented. Static evidence generation uses original run IDs and labels. Direct-file preview generated from the same source.
- Task 4: complete. Isolated Chrome checked 320/360/390/430/1440 widths, 390x600 height, 200% text at 320/390/430, keyboard rail and summary, reduced motion, app-script-free reading, complete core flow, skipped initial vote and final-vote-first path. Viewport emulation is not a physical phone test.
- Final review: fresh gpt-6.2-astra reviewer read source and canonical detector records. No Critical findings; two Important findings, no deferred minors and no declined judgments.
- Final: fixed retroactive initial vote — Node regression RED→GREEN and browser final-vote-first path confirms all initial buttons disabled and original choice stays absent. Feedback no longer asserts that unopened records were read.
- Final: fixed short sticky TOC — browser reproduction bottom 436px in a 320px viewport, then 286px with internal scrolling and the last link reachable.
- Final: fixed 320px/200% research value overflow — observed document width 343px before the responsive number change, then 305px in a 320px viewport.
- Final: fixed counter reversion during native smooth scrolling — before fix the animation reported both 2/3 and 1/3; after fix all sampled frames stay 2/3. Two rapid Next activations reach aligned 3/3 with Next disabled. User gestures can take over from a button animation.
- Native server binding is denied. The exact generated file preview was SHA-verified in the isolated browser. Source image hashes were checked there as well. No production deployment, account action, merge, commit, or push occurred.
- Known test-environment messages came from a Chrome extension's isolated-world scripts on file URLs; final application error list is empty. Both are recorded separately in browser-checks.json.
- Temporary browser sessions were closed. No project files or original research were removed.
