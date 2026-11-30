(function (root) {
  'use strict';
  const fonts = {
    serif: "'Noto Serif KR','AppleMyungjo','Batang',serif",
    sans: "-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif",
    mono: "'SFMono-Regular',Consolas,monospace"
  };
  const scenes = [
    ['submission', '제출 앞에서', '내용에 대한 고민에 의심받을 걱정이 더해졌다.'],
    ['process', '만들어진 과정', '팀의 판단과 도움받은 범위를 함께 본다.'],
    ['interview', '입증만 하면 된다', '설명하면 된다는 안내 뒤에도 불안은 남았다.'],
    ['numbers', '숫자를 의심하면서도', '도구를 의심하면서 타인의 판단에 대비한다.'],
    ['questions', '무엇을 설명해야 하나', '질문마다 필요한 자료와 그 한계가 다르다.'],
    ['enough', '충분한 설명', '검토할 내용과 검토를 마칠 조건을 묻는다.']
  ];
  const objects = ['desk', 'manuscript', 'report', 'records', 'podium', 'benches', 'floor', 'wall'];
  const ranges = {
    bodySize: [12, 32], titleSize: [24, 120], lineHeight: [1.1, 3], tracking: [-0.12, 0.3],
    titleTracking: [-0.15, 0.3], contentWidth: [280, 1100], sectionSpace: [24, 220],
    yaw: [-180, 180], pitch: [5, 85], distance: [3, 30], fov: [20, 90],
    targetX: [-10, 10], targetY: [-2, 8], targetZ: [-10, 10], exposure: [0.2, 2.5],
    x: [-12, 12], y: [-4, 10], z: [-12, 12], rx: [-180, 180], ry: [-180, 180], rz: [-180, 180],
    sx: [0.1, 4], sy: [0.1, 4], sz: [0.1, 4], roughness: [0, 1],
    fontSize: [8, 240], letterSpacing: [-0.15, 0.5], padding: [0, 320], radius: [0, 300], opacity: [0, 1], left: [0, 160], bottom: [40, 240],
    offsetX: [-6000, 6000], offsetY: [-6000, 6000], width: [0, 6000], height: [0, 6000], rotation: [-180, 180], zIndex: [-10, 1000],
    borderWidth: [0, 40], borderTopWidth: [0, 40], borderRightWidth: [0, 40], borderBottomWidth: [0, 40], borderLeftWidth: [0, 40],
    marginTop: [-1000, 1000], marginRight: [-1000, 1000], marginBottom: [-1000, 1000], marginLeft: [-1000, 1000]
  };
  const defaultCamera = (index) => ({ yaw: [28, 35, 0, -24, 40, 24][index], pitch: [33, 52, 20, 38, 50, 48][index], distance: [13, 10, 15, 11, 11, 23][index], fov: 42, targetX: 0, targetY: 1, targetZ: 0 });
  function defaults() {
    return { version: 1, designVersion: 2, global: { paper: '#dedbcf', ink: '#14213a', accent: '#173fc4', surface: '#f4f2e9', muted: '#565e57', line: '#adafa5', bodyFont: fonts.serif, titleFont: fonts.serif, bodySize: 18, titleSize: 48, lineHeight: 1.95, tracking: -0.025, titleTracking: -0.065, contentWidth: 640, sectionSpace: 112, showRules: true }, elements: {}, nodes: { story: [], legacy: [] }, scenes: Object.fromEntries(scenes.map(([id], i) => [id, { camera: defaultCamera(i), caption: { titleFont: fonts.sans, bodyFont: fonts.sans, titleSize: 30, bodySize: 12, tracking: -0.06, lineHeight: 1.8, color: '#14213a', left: 28, bottom: 66, titleText: scenes[i][1], bodyText: scenes[i][2], titleVisible: true, bodyVisible: true }, background: '#d0cebf', surface: '#bac0c7', paper: '#f4f2e9', accent: '#173fc4', exposure: 1.15, grid: false, shadows: true, objects: {} }])) };
  }
  const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const font = v => typeof v === 'string' && v.length < 180 && /^[\p{L}\p{N}\s,'".\-_]+$/u.test(v);
  const nodeId = v => typeof v === 'string' && /^#studio-node-([a-z0-9][a-z0-9-]{0,63})$/.exec(v)?.[1];
  const selector = v => typeof v === 'string' && v.length <= 1200 && (!!nodeId(v) || /^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9][0-9]*\))*$/.test(v));
  const plainText = v => typeof v === 'string' && v.length <= 20000;
  const imageSource = v => typeof v === 'string' && (['assets/logo.svg', 'assets/conceptimg.png'].includes(v) || /^research\/images\/[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|gif)$/i.test(v) || v.length <= 3000000 && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(v));
  function number(v, key, fallback) { return typeof v === 'number' && Number.isFinite(v) ? Math.min(ranges[key][1], Math.max(ranges[key][0], v)) : fallback; }
  function elementStyle(input) {
    const out = {};
    if (!input || typeof input !== 'object') return out;
    for (const key of ['color', 'backgroundColor', 'borderColor']) if (color(input[key])) out[key] = input[key];
    if (font(input.fontFamily)) out.fontFamily = input.fontFamily;
    for (const key of ['fontSize', 'letterSpacing', 'lineHeight', 'padding', 'radius', 'opacity', 'offsetX', 'offsetY', 'width', 'height', 'rotation', 'zIndex', 'borderWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft']) if (typeof input[key] === 'number' && Number.isFinite(input[key])) out[key] = number(input[key], key, ranges[key][0]);
    if ([300, 400, 500, 600, 700, 800, 900].includes(input.fontWeight)) out.fontWeight = input.fontWeight;
    if (['left', 'center', 'right', 'justify'].includes(input.textAlign)) out.textAlign = input.textAlign;
    if (plainText(input.text)) out.text = input.text;
    for (const key of ['hidden', 'removed', 'hideDecorations', 'clipContent', 'transparentBackground']) if (typeof input[key] === 'boolean') out[key] = input[key];
    if (['flow', 'free'].includes(input.layoutMode)) out.layoutMode = input.layoutMode;
    if (['solid', 'dashed', 'dotted'].includes(input.borderStyle)) out.borderStyle = input.borderStyle;
    if (['contain', 'cover', 'fill'].includes(input.objectFit)) out.objectFit = input.objectFit;
    return out;
  }
  function normalizeNodes(items) {
    const records = new Map(); let imageBytes = 0;
    for (const item of Array.isArray(items) ? items.slice(0, 150) : []) {
      if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(item.id) || records.has(item.id) || !['text', 'line', 'rect', 'image', 'frame'].includes(item.kind) || !selector(item.parent)) continue;
      if (item.kind === 'image' && (!imageSource(item.src) || (imageBytes += item.src.length) > 8000000)) continue;
      const record = { id: item.id, kind: item.kind, parent: item.parent, props: elementStyle(item.props) };
      if (selector(item.after) && nodeId(item.after) !== item.id) record.after = item.after;
      if (typeof item.label === 'string') record.label = item.label.slice(0, 100);
      if (item.kind === 'image') record.src = item.src;
      records.set(item.id, record);
    }
    function valid(record, visited = new Set()) {
      if (visited.has(record.id)) return false;
      const id = nodeId(record.parent); if (!id) return true;
      const parent = records.get(id); if (!parent || parent.kind !== 'frame') return false;
      visited.add(record.id); return valid(parent, visited);
    }
    return [...records.values()].filter(record => valid(record));
  }
  function normalize(input) {
    if (!input || input.version !== 1 || !input.global || !input.scenes) throw new Error('아기들의 재판 편집 설정(version 1) 파일을 선택해 주세요.');
    const out = defaults();
    for (const key of Object.keys(out.global)) {
      const value = input.global[key];
      if (typeof out.global[key] === 'boolean') { if (typeof value === 'boolean') out.global[key] = value; }
      else if (key in ranges) out.global[key] = number(value, key, out.global[key]);
      else if (key.endsWith('Font') ? font(value) : color(value)) out.global[key] = value;
    }
    for (const [key, value] of Object.entries(input.elements || {}).slice(0, 400)) {
      const [scope, path] = key.split('|');
      if (['story', 'legacy'].includes(scope) && selector(path)) out.elements[key] = elementStyle(value);
    }
    for (const scope of ['story', 'legacy']) out.nodes[scope] = normalizeNodes(input.nodes?.[scope]);
    for (const [id] of scenes) {
      const source = input.scenes[id]; if (!source || typeof source !== 'object') continue;
      const dest = out.scenes[id];
      for (const key of Object.keys(dest.camera)) dest.camera[key] = number(source.camera?.[key], key, dest.camera[key]);
      for (const key of Object.keys(dest.caption)) {
        const value = source.caption?.[key];
        if (typeof dest.caption[key] === 'boolean') { if (typeof value === 'boolean') dest.caption[key] = value; }
        else if (key.endsWith('Text')) { if (plainText(value)) dest.caption[key] = value; }
        else if (key in ranges) dest.caption[key] = number(value, key, dest.caption[key]);
        else if (key.endsWith('Font') ? font(value) : color(value)) dest.caption[key] = value;
      }
      for (const key of ['background', 'surface', 'paper', 'accent']) if (color(source[key])) dest[key] = source[key];
      dest.exposure = number(source.exposure, 'exposure', dest.exposure);
      for (const key of ['grid', 'shadows']) if (typeof source[key] === 'boolean') dest[key] = source[key];
      for (const id of objects) {
        const sourceObject = source.objects?.[id]; if (!sourceObject) continue;
        const object = {};
        for (const key of ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'roughness']) if (typeof sourceObject[key] === 'number' && Number.isFinite(sourceObject[key])) object[key] = number(sourceObject[key], key, key.startsWith('s') ? 1 : 0);
        if (color(sourceObject.color)) object.color = sourceObject.color;
        if (typeof sourceObject.visible === 'boolean') object.visible = sourceObject.visible;
        dest.objects[id] = object;
      }
    }
    if (input.designVersion !== 2) {
      // Upgrade the previous defaults while preserving deliberate edits and font references.
      const fresh = defaults(), oldGlobal = { paper: '#eee9df', ink: '#22201e', accent: '#c8462e', surface: '#faf8f2', muted: '#615e56', line: '#c6bfb2', titleSize: 64, lineHeight: 2, titleTracking: -0.06, contentWidth: 700, sectionSpace: 104 };
      for (const [key, value] of Object.entries(oldGlobal)) if (input.global[key] === value) out.global[key] = fresh.global[key];
      const oldSpace = { background: '#e5e5e1', surface: '#c4beb1', paper: '#fffdf4', accent: '#423c39' };
      for (const [id] of scenes) {
        for (const [key, value] of Object.entries(oldSpace)) if (input.scenes[id]?.[key] === value) out.scenes[id][key] = fresh.scenes[id][key];
        if (input.scenes[id]?.caption?.color === '#26282a') out.scenes[id].caption.color = fresh.scenes[id].caption.color;
      }
      const migrated = {};
      for (const [key, value] of Object.entries(out.elements)) {
        const match = key.match(/^story\|body > main:nth-of-type\(1\) > section:nth-of-type\(([1-6])\)(.*)$/);
        if (!match) { migrated[key] = value; continue; }
        let tail = match[2];
        if (/^ > (h2|p):/.test(tail)) tail = ' > header:nth-of-type(1)' + tail;
        else if (tail.startsWith(' > div:')) tail = ' > div:nth-of-type(1)' + tail;
        migrated[`story|body > main:nth-of-type(1) > section:nth-of-type(${Number(match[1]) + 1})${tail}`] = value;
      }
      out.elements = migrated;
    }
    return out;
  }
  const api = { fonts, scenes, objects, ranges, defaults, normalize, elementStyle, selector, nodeId, normalizeNodes, imageSource };
  root.CourtStudioSettings = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
