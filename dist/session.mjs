const choices = new Set(['photo', 'ai', 'unsure']);
function valid(choice) {
  if (!choices.has(choice)) throw new RangeError('Unknown judgment');
}

export function createSession() {
  return { initial: null, revised: null, evidenceOpened: false };
}
export function chooseInitial(session, choice) {
  valid(choice);
  return session.evidenceOpened || session.revised !== null ? session : { ...session, initial: choice };
}
export function openEvidence(session) {
  return { ...session, evidenceOpened: true };
}
export function reviseChoice(session, choice) {
  valid(choice);
  return { ...session, revised: choice };
}
export function reflection(session) {
  let kind = 'unselected';
  if (session.initial && !session.revised) kind = 'awaiting';
  else if (!session.initial && session.revised) kind = 'first-at-end';
  else if (session.initial && session.revised) kind = session.initial === session.revised ? 'retained' : 'changed';
  return { kind, initial: session.initial, revised: session.revised };
}
export function indicator(run) {
  if (run.status !== 'completed') return { label: '점수 미확보', value: null, isAI: false };
  return { label: run.raw_score_label, value: run.raw_score,
    isAI: ['AI Likelihood', 'GenAI'].includes(run.raw_score_label) };
}
