import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, chooseInitial, openEvidence, reviseChoice, reflection, indicator } from '../dist/session.mjs';

// These protect provenance of a visitor's choices, not the wording of the UI.
test('reading without voting never invents an initial judgment', () => {
  const session = openEvidence(createSession());
  assert.equal(session.initial, null);
  assert.equal(reflection(session).kind, 'unselected');
  assert.equal(reflection(reviseChoice(session, 'unsure')).kind, 'first-at-end');
});
test('evidence freezes the initial judgment while revision keeps both choices', () => {
  const first = chooseInitial(createSession(), 'photo');
  const opened = openEvidence(first);
  const overwritten = chooseInitial(opened, 'ai');
  assert.equal(overwritten.initial, 'photo');
  const revised = reviseChoice(opened, 'unsure');
  assert.equal(revised.initial, 'photo');
  assert.equal(revised.revised, 'unsure');
  assert.equal(first.evidenceOpened, false);
  assert.equal(reflection(revised).kind, 'changed');
});
test('a retained judgment is distinct from an unmade revision', () => {
  const opened = openEvidence(chooseInitial(createSession(), 'ai'));
  assert.equal(reflection(opened).kind, 'awaiting');
  assert.equal(reflection(reviseChoice(opened, 'ai')).kind, 'retained');
});
test('unexpected values cannot become recorded judgments', () => {
  assert.throws(() => chooseInitial(createSession(), 'real'), RangeError);
  assert.throws(() => reviseChoice(createSession(), null), RangeError);
});
test('jumping to a final judgment cannot create a retroactive initial vote', () => {
  const finalFirst = reviseChoice(createSession(), 'ai');
  const retroactive = chooseInitial(finalFirst, 'photo');
  assert.equal(retroactive.initial, null);
  assert.equal(retroactive.revised, 'ai');
  assert.equal(retroactive.evidenceOpened, false);
  assert.equal(reflection(retroactive).kind, 'first-at-end');
});
test('digitally edited likelihood remains its own indicator', () => {
  const output = indicator({ status: 'completed', raw_score_label: 'Digitally Edited Likelihood', raw_score: '3%', raw_ai_likelihood: null });
  assert.equal(output.label, 'Digitally Edited Likelihood');
  assert.equal(output.value, '3%');
  assert.equal(output.isAI, false);
});
test('a displayed upper bound is not turned into a point probability', () => {
  const output = indicator({ status: 'completed', raw_score_label: 'GenAI', raw_score: '<10%' });
  assert.equal(output.value, '<10%');
  assert.equal(output.isAI, true);
});
test('failed outcomes never present stale hidden template scores as results', () => {
  const output = indicator({ status: 'usage_limit', raw_score: '0%', raw_score_label: 'GenAI' });
  assert.equal(output.value, null);
  assert.equal(output.label, '점수 미확보');
});
