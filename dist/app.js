import { createSession, chooseInitial, openEvidence, reviseChoice, reflection, indicator } from './session.mjs';

const labels = { photo: '촬영 사진 같아요', ai: 'AI로 만든 것 같아요', unsure: '아직 모르겠어요' };
let session = createSession();
const firstEvidence = document.getElementById('first-evidence');
const firstButtons = [...document.querySelectorAll('[data-initial]')];
const reminder = document.getElementById('initial-reminder');
const reflectionText = document.getElementById('reflection');

function updateReflection() {
  reminder.textContent = session.initial ? `처음에는 “${labels[session.initial]}”라고 골랐어요.` : '첫 판단을 남기지 않았어요. 지금부터 골라도 괜찮아요.';
  const kind = reflection(session).kind;
  const text = {
    unselected: '지금의 생각을 남겨보세요.',
    awaiting: '기록을 읽은 뒤, 지금의 생각을 남겨보세요.',
    'first-at-end': '첫 판단은 남기지 않고 마지막 자리에서 처음 고른 생각이에요. 그 판단도 그대로 남겨둘게요.',
    changed: '판단이 달라졌어요. 무엇을 새로 알게 됐는지, 그 이유를 잠시 생각해보세요.',
    retained: '판단은 같아요. 처음과 지금, 판단의 근거도 같은지 잠시 생각해보세요.'
  };
  reflectionText.textContent = text[kind];
}
firstButtons.forEach(button => button.addEventListener('click', () => {
  session = chooseInitial(session, button.dataset.initial);
  firstButtons.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.initial === session.initial)));
  document.getElementById('first-feedback').textContent = `“${labels[session.initial]}”를 골랐어요. 아래에서 검사 기록을 열어보세요.`;
  updateReflection();
}));
firstEvidence.addEventListener('toggle', () => {
  if (!firstEvidence.open) return;
  session = openEvidence(session);
  firstButtons.forEach(button => { button.disabled = true; });
  document.getElementById('first-feedback').textContent = session.initial
    ? `첫 판단 “${labels[session.initial]}”를 보관했어요. 이야기 끝에서 다시 골라볼 수 있어요.`
    : '선택 없이 기록을 읽고 있어요. 이야기 끝에서 지금의 생각을 남길 수 있어요.';
  updateReflection();
});
document.querySelectorAll('[data-revised]').forEach(button => button.addEventListener('click', () => {
  session = reviseChoice(session, button.dataset.revised);
  firstButtons.forEach(item => { item.disabled = true; });
  document.getElementById('first-feedback').textContent = session.initial
    ? `첫 판단 “${labels[session.initial]}”를 보관했어요. 마지막 자리의 선택과 구분해 남겨둘게요.`
    : '마지막 자리에서 먼저 생각을 남겼어요. 첫 판단은 미선택으로 보관합니다.';
  document.querySelectorAll('[data-revised]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  updateReflection();
}));

// All scores remain readable in HTML. Enhancement uses the same unmodified labels.
const cases = JSON.parse(document.getElementById('case-data').textContent);
cases.forEach(item => item.runs.forEach(run => {
  const root = document.querySelector(`[data-run-id="${run.run_id}"]`);
  if (!root) return;
  const display = indicator(run);
  root.querySelector('[data-score-label]').textContent = display.label;
  root.querySelector('[data-score-value]').textContent = display.value ?? '—';
}));

const rail = document.getElementById('case-rail');
const cards = [...rail.querySelectorAll('.case-card')];
const previous = document.getElementById('case-prev');
const next = document.getElementById('case-next');
let caseIndex = 0;
let railTarget = null;
function renderCasePosition() {
  previous.disabled = caseIndex === 0;
  next.disabled = caseIndex === cards.length - 1;
  document.getElementById('case-counter').textContent = `${caseIndex + 1} / ${cards.length}`;
}
function moveCase(delta) {
  caseIndex = Math.max(0, Math.min(cards.length - 1, (railTarget ?? caseIndex) + delta));
  railTarget = caseIndex;
  rail.scrollTo({ left: cards[caseIndex].offsetLeft - cards[0].offsetLeft, behavior: reducedMotion() ? 'instant' : 'smooth' });
  renderCasePosition();
}
previous.addEventListener('click', () => moveCase(-1));
next.addEventListener('click', () => moveCase(1));
let railFrame = false;
rail.addEventListener('scroll', () => {
  if (railFrame) return;
  railFrame = true;
  requestAnimationFrame(() => {
    if (railTarget !== null) {
      const targetLeft = cards[railTarget].offsetLeft - cards[0].offsetLeft;
      // Native snapping can differ by the rail's 3px inner padding.
      if (Math.abs(rail.scrollLeft - targetLeft) < 5) railTarget = null;
      else { railFrame = false; return; }
    }
    const edge = rail.getBoundingClientRect().left;
    let distance = Infinity;
    cards.forEach((card, i) => {
      const current = Math.abs(card.getBoundingClientRect().left - edge);
      if (current < distance) { distance = current; caseIndex = i; }
    });
    renderCasePosition(); railFrame = false;
  });
}, { passive: true });
// A visitor's gesture takes control from an in-flight button animation.
['pointerdown', 'touchstart', 'wheel'].forEach(type => {
  rail.addEventListener(type, () => { railTarget = null; }, { passive: true });
});
rail.addEventListener('focusin', event => {
  const focusedCard = event.target.closest('.case-card');
  if (focusedCard && cards.indexOf(focusedCard) !== railTarget) railTarget = null;
});
rail.addEventListener('keydown', event => {
  if (event.target !== rail || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault(); moveCase(event.key === 'ArrowRight' ? 1 : -1);
});

const stages = [
  ['“내가 말하려는 건 무엇이지?”', '생각을 전달하기 위해 문장을 쓴다.'],
  ['“이 문장, AI가 쓴 것처럼 보이나?”', '의미보다 판정이 먼저 눈에 들어온다.'],
  ['“내 문장인데, 다시 바꿔야 하나?”', '내용을 다듬는 시간과 의심을 피하는 시간이 뒤섞인다.'],
  ['“이제는 나를 믿어 줄까?”', '문장을 고쳤지만, 불안이 끝났는지는 알 수 없다.']
];
let stage = 0;
function setStage(value) {
  stage = value;
  document.getElementById('loop-voice').textContent = stages[stage][0];
  document.getElementById('loop-explain').textContent = stages[stage][1];
  document.querySelectorAll('[data-loop]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.loop) === stage)));
  document.getElementById('loop-next').textContent = stage === 3 ? '다시 작성으로' : '다음 과정';
}
document.querySelectorAll('[data-loop]').forEach(button => button.addEventListener('click', () => setStage(Number(button.dataset.loop))));
document.getElementById('loop-next').addEventListener('click', () => setStage((stage + 1) % stages.length));

document.querySelectorAll('[data-condition]').forEach(button => button.addEventListener('click', () => {
  const edited = button.dataset.condition === 'edited';
  document.querySelectorAll('[data-condition]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  const value = edited ? 11.6 : 61.3;
  document.getElementById('research-value').textContent = value;
  const dots = document.getElementById('dot-grid');
  [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i < Math.round(value)));
  dots.setAttribute('aria-label', `${edited ? 'AI 어휘 교정 후' : '원문'} 평균 오탐 비율 ${value}%`);
  document.getElementById('chart-explanation').textContent = edited
    ? 'AI가 어휘를 손보자, 평균 오탐 비율이 49.7%p 낮아졌다.'
    : '사람이 작성했지만, 10편 중 약 6편꼴로 의심받았다.';
}));
const seatQuestions = {
  judge: '내가 가진 것은 증거일까, 익숙하지 않은 것에 대한 불안일까.',
  defendant: '내가 도움받은 부분과 직접 결정한 부분을, 지워지지 않는 말로 설명할 수 있을까.',
  pause: '지금 결론을 내리지 않아도 괜찮다. 아직 듣지 못한 과정이 있을 수 있으니까.'
};
document.querySelectorAll('[data-seat]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-seat]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  document.getElementById('seat-response').textContent = seatQuestions[button.dataset.seat];
}));

const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
let manualReduced = false;
function reducedMotion() { return systemMotion.matches || manualReduced; }
const motionButton = document.getElementById('motion-toggle');
function renderMotion() {
  document.documentElement.classList.toggle('reduce-motion', reducedMotion());
  motionButton.setAttribute('aria-pressed', String(reducedMotion()));
  motionButton.textContent = systemMotion.matches ? '시스템 설정: 움직임 줄임' : manualReduced ? '기본 움직임으로' : '움직임 줄이기';
  motionButton.disabled = systemMotion.matches;
  if (reducedMotion()) document.querySelector('.cover-objects').style.translate = 'none';
}
motionButton.addEventListener('click', () => { manualReduced = !manualReduced; renderMotion(); });
systemMotion.addEventListener('change', renderMotion);
renderMotion();

let scrollFrame = false;
function updateProgress() {
  const available = document.documentElement.scrollHeight - innerHeight;
  const percentage = available > 0 ? Math.min(100, Math.max(0, scrollY / available * 100)) : 0;
  document.getElementById('reading-progress').style.width = `${percentage}%`;
  document.getElementById('progress-label').textContent = `${Math.round(percentage)}%`;
  if (!reducedMotion() && scrollY < innerHeight && !document.querySelector('.concept-plate')) {
    document.querySelector('.cover-objects').style.translate = `0 ${Math.min(8, scrollY * .014)}px`;
  }
  scrollFrame = false;
}
function scheduleProgress() {
  if (!scrollFrame) { scrollFrame = true; requestAnimationFrame(updateProgress); }
}
addEventListener('scroll', scheduleProgress, { passive: true });
addEventListener('resize', () => { railTarget = null; scheduleProgress(); renderCasePosition(); });
if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) document.getElementById('chapter-position').textContent = entry.target.dataset.chapter;
  }, { rootMargin: '-15% 0px -50% 0px', threshold: 0 });
  document.querySelectorAll('[data-chapter]').forEach(section => observer.observe(section));
}
document.querySelectorAll('a[href^="#"]').forEach(anchor => anchor.addEventListener('click', () => {
  const target = document.getElementById(anchor.getAttribute('href').slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
  if (target?.closest('details')) target.closest('details').open = true;
  if (anchor.closest('.contents')) document.querySelector('.contents').open = false;
}));

// Progressive enhancement is revealed only after its event handlers are ready.
firstEvidence.open = false;
document.querySelectorAll('[data-enhancement]').forEach(element => { element.hidden = false; });
document.documentElement.classList.add('enhanced');
updateReflection();
updateProgress();
