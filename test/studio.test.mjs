import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../dist/studio-settings.js';

test('JSON round trips preserve independently edited scenes and article scopes', () => {
  const settings = S.defaults();
  settings.scenes.submission.camera.yaw = 61;
  settings.scenes.process.objects.desk = { x: 2, color: '#123456', visible: false };
  settings.scenes.enough.caption.titleFont = 'Batang, serif';
  settings.elements['story|body > main:nth-of-type(1) > h2:nth-of-type(1)'] = { fontSize: 48, letterSpacing: .035 };
  settings.elements['legacy|body > main:nth-of-type(1) > h2:nth-of-type(1)'] = { fontSize: 32 };
  assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(settings))), settings);
  assert.equal(settings.scenes.process.camera.yaw, 35);
  assert.deepEqual(settings.scenes.submission.objects, {});
});

test('imported camera and object values stay finite and within usable bounds', () => {
  const settings = S.defaults();
  settings.scenes.submission.camera = { yaw: Infinity, pitch: -90, distance: 0, fov: 200, targetX: NaN };
  settings.scenes.submission.objects.desk = { sx: 0, y: Infinity, rz: -400, color: 'red;display:none', visible: false };
  const normalized = S.normalize(settings).scenes.submission;
  assert.equal(normalized.camera.yaw, 28);
  assert.equal(normalized.camera.pitch, 5);
  assert.equal(normalized.camera.distance, 3);
  assert.equal(normalized.camera.fov, 90);
  assert.equal(normalized.camera.targetX, 0);
  assert.deepEqual(normalized.objects.desk, { sx: .1, rz: -180, visible: false });
});

test('import rejects injected CSS, arbitrary selectors, and unsupported attributes', () => {
  const settings = S.defaults();
  settings.global.bodyFont = 'serif;}body{display:none';
  settings.elements = {
    'story|body > p:nth-of-type(1)': { fontSize: 22, backgroundImage: 'url(https://example.com)', onclick: 'alert(1)', color: '#abc123' },
    'story|body,script': { opacity: .1 },
    'unknown|body': { fontSize: 100 },
    'body': { fontSize: 100 }
  };
  const normalized = S.normalize(settings);
  assert.equal(normalized.global.bodyFont, S.fonts.serif);
  assert.deepEqual(normalized.elements, { 'story|body > p:nth-of-type(1)': { color: '#abc123', fontSize: 22 } });
});

test('unsupported files fail without being mistaken for a valid reset', () => {
  for (const value of [null, [], {}, { version: 2, global: {}, scenes: {} }]) assert.throws(() => S.normalize(value), /version 1/);
});

test('normalization leaves the caller and other default instances untouched', () => {
  const input = S.defaults(), other = S.defaults();
  input.global.titleSize = 900;
  input.scenes.interview.objects.desk = { sx: 7 };
  const result = S.normalize(input);
  assert.equal(input.global.titleSize, 900);
  assert.equal(input.scenes.interview.objects.desk.sx, 7);
  assert.equal(result.global.titleSize, 120);
  assert.equal(result.scenes.interview.objects.desk.sx, 4);
  assert.deepEqual(other.scenes.interview.objects, {});
});

test('the reference redesign upgrades old defaults while preserving fonts, camera edits, and element styles', () => {
  const previous = S.defaults();
  delete previous.designVersion;
  Object.assign(previous.global, { paper: '#eee9df', ink: '#22201e', accent: '#005577', bodyFont: "'My Font',serif", titleSize: 64 });
  previous.scenes.submission.surface = '#c4beb1';
  previous.scenes.submission.camera.yaw = 72;
  previous.elements = {
    'story|body > main:nth-of-type(1) > section:nth-of-type(1) > h2:nth-of-type(1)': { color: '#112233' },
    'story|body > main:nth-of-type(1) > section:nth-of-type(3) > div:nth-of-type(1) > p:nth-of-type(1)': { fontFamily: "'My Font',serif" },
    'legacy|body > main:nth-of-type(1) > section:nth-of-type(1)': { padding: 32 }
  };
  const result = S.normalize(previous);
  assert.equal(result.designVersion, 2);
  assert.equal(result.global.paper, S.defaults().global.paper);
  assert.equal(result.global.titleSize, S.defaults().global.titleSize);
  assert.equal(result.global.accent, '#005577');
  assert.equal(result.global.bodyFont, "'My Font',serif");
  assert.equal(result.scenes.submission.surface, S.defaults().scenes.submission.surface);
  assert.equal(result.scenes.submission.camera.yaw, 72);
  assert.deepEqual(result.elements['story|body > main:nth-of-type(1) > section:nth-of-type(2) > header:nth-of-type(1) > h2:nth-of-type(1)'], { color: '#112233' });
  assert.deepEqual(result.elements['story|body > main:nth-of-type(1) > section:nth-of-type(4) > div:nth-of-type(1) > div:nth-of-type(1) > p:nth-of-type(1)'], { fontFamily: "'My Font',serif" });
  assert.deepEqual(result.elements['legacy|body > main:nth-of-type(1) > section:nth-of-type(1)'], { padding: 32 });
  assert.deepEqual(S.normalize(result), result);
});

test('the current design can deliberately select a previous palette color', () => {
  const current = S.defaults();
  current.global.paper = '#eee9df';
  current.global.titleSize = 64;
  assert.equal(S.normalize(current).global.paper, '#eee9df');
  assert.equal(S.normalize(current).global.titleSize, 64);
});
