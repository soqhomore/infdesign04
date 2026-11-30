import test from 'node:test';
import assert from 'node:assert/strict';
import F from '../dist/studio-fonts.js';
import S from '../dist/studio-settings.js';

test('font files reject unsupported formats and oversized files before reading their contents', async () => {
  const unreadable = { arrayBuffer() { throw new Error('should not read'); } };
  await assert.rejects(F.fromFile({ ...unreadable, name: 'image.svg', size: 100 }), /TTF/);
  await assert.rejects(F.fromFile({ ...unreadable, name: 'empty.ttf', size: 0 }), /20MB/);
  await assert.rejects(F.fromFile({ ...unreadable, name: 'large.otf', size: 21 * 1024 * 1024 }), /20MB/);
});

test('identical font bytes keep the same reference when renamed or exported', async () => {
  const data = new Uint8Array([0, 1, 0, 0, 12, 34, 56, 78]).buffer;
  const file = await F.fromFile({ name: '나의 폰트.ttf', size: data.byteLength, arrayBuffer: async () => data });
  const renamed = await F.fromFile({ name: 'renamed.OTF', size: data.byteLength, arrayBuffer: async () => data });
  assert.equal(file.id, renamed.id);
  assert.equal(file.name, '나의 폰트');
  const packed = { ...file, data: Buffer.from(data).toString('base64') };
  assert.deepEqual(await F.unpack([packed]), [file]);
  const settings = S.defaults(), value = F.family(file);
  settings.global.bodyFont = value;
  settings.global.titleFont = value;
  settings.scenes.submission.caption.titleFont = value;
  settings.elements['story|body'] = { fontFamily: value };
  assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(settings))), settings);
});

test('portable settings reject forged font references and executable sources', async () => {
  const data = new Uint8Array([0, 1, 0, 0]).buffer;
  const file = await F.fromFile({ name: 'test.ttf', size: data.byteLength, arrayBuffer: async () => data });
  await assert.rejects(F.unpack([{ ...file, data: 'AAAA' }]), /일치/);
  await assert.rejects(F.unpack([{ ...file, data: '<invalid>' }]), /데이터/);
  await assert.rejects(F.unpack([{ id: file.id, name: 'remote', source: 'url', data: 'https://example.com/font.ttf' }]), /지원하지/);
  await assert.rejects(F.unpack([{ ...file, id: 'x);body{display:none}', data: 'AAAA' }]), /정보/);
  await assert.rejects(F.unpack({}), /형식/);
  assert.deepEqual(await F.unpack(undefined), []);
});

test('installed faces preserve style names and round trip without embedding system font bytes', async () => {
  const regular = await F.fromLocal({ postscriptName: 'Pretendard-Regular', fullName: 'Pretendard Variable', family: 'Pretendard', style: 'Regular' });
  const bold = await F.fromLocal({ postscriptName: 'Pretendard-Bold', fullName: 'Pretendard Variable', family: 'Pretendard', style: 'Bold' });
  assert.notEqual(regular.id, bold.id);
  assert.match(bold.name, /Bold/);
  assert.equal('data' in bold, false);
  assert.deepEqual(await F.unpack([regular, bold]), [regular, bold]);
});
